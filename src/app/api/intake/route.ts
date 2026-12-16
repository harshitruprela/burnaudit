import { NextResponse } from "next/server";
import { z } from "zod";
import { extractWorkloadWithGemini } from "@/lib/intake/prompt";
import { INTAKE_MAX_CHARS } from "@/lib/intake/schema";
import { checkIpRateLimit, extractClientIp } from "@/lib/security/rate-limit";

const RequestSchema = z.object({
  description: z.string().trim().min(1).max(INTAKE_MAX_CHARS),
});

export async function POST(request: Request) {
  const ip = extractClientIp(request.headers);
  const rate = checkIpRateLimit(`intake:${ip}`, 10, 15 * 60 * 1000);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        code: "RATE_LIMITED",
        message: `Too many AI intake requests. Try again in ${rate.retryAfterSeconds}s or enter your workload manually below.`,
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
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        code: "INVALID_OUTPUT",
        message: "Invalid JSON request body.",
      },
      { status: 400 },
    );
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        fallbackToManual: true,
        code: "INPUT_TOO_LONG",
        message: `Please enter between 1 and ${INTAKE_MAX_CHARS} characters, or use the manual form below.`,
      },
      { status: 400 },
    );
  }

  const result = await extractWorkloadWithGemini(parsed.data.description);
  if (!result.ok) {
    const status =
      result.code === "SPEND_CAP_REACHED"
        ? 429
        : result.code === "INPUT_TOO_LONG"
          ? 400
          : 503;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result, { status: 200 });
}
