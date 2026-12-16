import { Resend } from "resend";
import type { WorkloadAuditSummary } from "../pricing/types";

function formatUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

export async function sendReportEmail(params: {
  to: string;
  reportUrl: string;
  audit: WorkloadAuditSummary;
  intent: "save_report" | "meterline_call" | "price_drop_alert";
}): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return { sent: false, reason: "RESEND_API_KEY not configured" };
  }

  const from =
    process.env.RESEND_FROM_EMAIL || "BurnAudit <onboarding@resend.dev>";
  const resend = new Resend(apiKey);

  const monthlySavings = formatUsd(params.audit.totalSavingsWithMeterlineMonthly);
  const annualSavings = formatUsd(params.audit.annualSavingsWithMeterline);
  const currentSpend = formatUsd(params.audit.currentMonthlyCost);
  const optimisedSpend = formatUsd(
    params.audit.optimisedWithMeterlineMonthlyCost,
  );

  const subject =
    params.intent === "price_drop_alert"
      ? `BurnAudit price-drop alert enabled — your current stack (${currentSpend}/mo)`
      : `Your BurnAudit report: ${monthlySavings}/mo (${annualSavings}/yr) potential savings`;

  const meterlineNote =
    params.audit.savingsBand === "high"
      ? `<p style="margin:16px 0;padding:12px 16px;background:#ecfdf5;border-left:4px solid #059669;color:#065f46;"><strong>High-savings workload detected:</strong> Meterline's routing gateway + 20% committed-capacity pricing can capture these savings with zero code rewrites. Reply to this email to book a 15-minute architecture review.</p>`
      : "";

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;color:#0f172a;line-height:1.5;">
      <h1 style="font-size:20px;margin-bottom:8px;">Your BurnAudit LLM Cost Report</h1>
      <p style="color:#475569;margin-top:0;">Here is the permanent link to your shareable cost breakdown (email and company details are stripped from the public URL).</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;">
        <p style="margin:4px 0;"><strong>Current Monthly Spend:</strong> ${currentSpend}/mo</p>
        <p style="margin:4px 0;"><strong>Optimised Monthly Spend:</strong> ${optimisedSpend}/mo</p>
        <p style="margin:4px 0;color:#059669;"><strong>Potential Annual Savings:</strong> ${annualSavings}/yr</p>
      </div>
      ${meterlineNote}
      <p style="margin:20px 0;">
        <a href="${params.reportUrl}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:600;">View Full Interactive Report</a>
      </p>
      <p style="font-size:12px;color:#64748b;">Sent by BurnAudit (a free tool by Meterline).</p>
    </div>
  `;

  try {
    const { error } = await resend.emails.send({
      from,
      to: [params.to],
      subject,
      html,
    });
    if (error) {
      return { sent: false, reason: error.message };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Email send failed",
    };
  }
}
