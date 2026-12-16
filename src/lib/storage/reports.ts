import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";
import type { WorkloadAuditSummary, WorkloadLineInput } from "../pricing/types";

export interface PublicSavedReport {
  id: string;
  createdAt: string;
  workloadLines: WorkloadLineInput[];
  auditSummary: WorkloadAuditSummary;
}

export interface LeadCaptureInput {
  reportId: string;
  email: string;
  companyName?: string;
  role?: string;
  monthlySpendBand?: string;
  intent: "save_report" | "meterline_call" | "price_drop_alert";
}

// Local dev fallback when Supabase env vars are not yet configured
const devReportsStore = new Map<string, PublicSavedReport>();
const devLeadsStore: LeadCaptureInput[] = [];

function getServiceSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export function generateReportId(): string {
  return crypto.randomBytes(6).toString("base64url");
}

export async function savePublicReportAndLead(
  workloadLines: WorkloadLineInput[],
  auditSummary: WorkloadAuditSummary,
  lead?: Omit<LeadCaptureInput, "reportId">,
): Promise<{ report: PublicSavedReport; persistedToDb: boolean }> {
  const id = generateReportId();
  const createdAt = new Date().toISOString();

  const report: PublicSavedReport = {
    id,
    createdAt,
    workloadLines,
    auditSummary,
  };

  const supabase = getServiceSupabase();
  if (!supabase) {
    devReportsStore.set(id, report);
    if (lead) {
      devLeadsStore.push({ ...lead, reportId: id });
    }
    return { report, persistedToDb: false };
  }

  const { error: reportErr } = await supabase.from("reports").insert({
    id,
    created_at: createdAt,
    workload_lines: workloadLines,
    audit_summary: auditSummary,
    monthly_savings_usd: Number(
      auditSummary.totalSavingsWithMeterlineMonthly.toFixed(2),
    ),
    annual_savings_usd: Number(
      auditSummary.annualSavingsWithMeterline.toFixed(2),
    ),
  });

  if (reportErr) {
    throw new Error(`Failed to save report: ${reportErr.message}`);
  }

  if (lead) {
    const { error: leadErr } = await supabase.from("leads").insert({
      report_id: id,
      email: lead.email.trim().toLowerCase(),
      company_name: lead.companyName?.trim() || null,
      role: lead.role?.trim() || null,
      monthly_spend_band: lead.monthlySpendBand?.trim() || null,
      intent: lead.intent,
    });
    if (leadErr) {
      throw new Error(`Failed to save lead: ${leadErr.message}`);
    }
  }

  return { report, persistedToDb: true };
}

/**
 * Fetches ONLY public fields (workload lines + audit summary).
 * Email, company name, and role are strictly excluded from public reads.
 */
export async function getPublicReportById(
  id: string,
): Promise<PublicSavedReport | null> {
  if (!/^[A-Za-z0-9_-]{6,32}$/.test(id)) {
    return null;
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    return devReportsStore.get(id) ?? null;
  }

  const { data, error } = await supabase
    .from("reports")
    .select("id, created_at, workload_lines, audit_summary")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return {
    id: data.id,
    createdAt: data.created_at,
    workloadLines: data.workload_lines as WorkloadLineInput[],
    auditSummary: data.audit_summary as WorkloadAuditSummary,
  };
}
