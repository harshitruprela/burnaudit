import { NextResponse } from "next/server";
import { z } from "zod";
import { evaluateWorkload } from "@/lib/cost-engine/engine";
import { sendReportEmail } from "@/lib/email/resend";
import { MODEL_BY_ID } from "@/lib/pricing/catalog";
import { checkIpRateLimit, extractClientIp } from "@/lib/security/rate-limit";
import { savePublicReportAndLead } from "@/lib/storage/reports";

const WorkloadLineSchema = z.object({
  id: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1).max(80),
  provider: z.enum([
    "openai",
    "anthropic",
    "google",
    "mistral",
    "deepseek",
    "together",
  ]),
  modelId: z.string().trim().min(1).max(64),
  requestsPerMonth: z.number().finite().positive().max(1_000_000_000),
  avgInputTokens: z.number().finite().int().min(1).max(2_000_000),
  avgOutputTokens: z.number().finite().int().min(0).max(384_000),
  taskType: z.enum([
    "chat",
    "classification",
    "summarisation",
    "code",
    "rag",
    "agentic",
  ]),
  qualityRequirement: z.enum(["frontier", "balanced", "economy"]),
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  deferrableBatchShare: z.number().finite().min(0).max(1),
});

const SaveReportSchema = z.object({
  workloadLines: z.array(WorkloadLineSchema).min(1).max(12),
  lead: z
    .object({
      email: z.string().trim().email().max(160),
      companyName: z.string().trim().max(100).optional(),
      role: z.string().trim().max(80).optional(),
      monthlySpendBand: z.string().trim().max(40).optional(),
      intent: z
        .enum(["save_report", "meterline_call", "price_drop_alert"])
        .default("save_report"),
    })
    .optional(),
});

function resolveBaseUrl(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  if (configured) return configured;
  const origin = request.headers.get("origin");
  if (origin) return origin.replace(/\/$/, "");
  const host = request.headers.get("host");
  if (host) {
    const proto = host.startsWith("localhost") ? "http" : "https";
    return `${proto}://${host}`;
  }
  return "http://localhost:3000";
}

export async function POST(request: Request) {
  const ip = extractClientIp(request.headers);
  const rate = checkIpRateLimit(`reports:${ip}`, 8, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        error: `Too many report submissions. Please wait ${rate.retryAfterSeconds}s and try again.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = SaveReportSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid report payload." },
      { status: 400 },
    );
  }

  for (const line of parsed.data.workloadLines) {
    if (!MODEL_BY_ID[line.modelId]) {
      return NextResponse.json(
        { error: `Unknown modelId: ${line.modelId}` },
        { status: 400 },
      );
    }
  }

  // Re-compute deterministically on the server so clients cannot forge savings figures
  const auditSummary = evaluateWorkload(parsed.data.workloadLines);

  try {
    const { report, persistedToDb } = await savePublicReportAndLead(
      parsed.data.workloadLines,
      auditSummary,
      parsed.data.lead,
    );

    const baseUrl = resolveBaseUrl(request);
    const reportUrl = `${baseUrl}/r/${report.id}`;

    let emailSent = false;
    let emailNote: string | undefined;

    if (parsed.data.lead) {
      const emailResult = await sendReportEmail({
        to: parsed.data.lead.email,
        reportUrl,
        audit: auditSummary,
        intent: parsed.data.lead.intent,
      });
      emailSent = emailResult.sent;
      emailNote = emailResult.reason;
    }

    return NextResponse.json(
      {
        reportId: report.id,
        reportUrl,
        persistedToDb,
        emailSent,
        emailNote,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save report.",
      },
      { status: 500 },
    );
  }
}
