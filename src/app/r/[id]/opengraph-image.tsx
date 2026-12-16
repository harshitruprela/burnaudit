import { ImageResponse } from "next/og";
import { getPublicReportById } from "@/lib/storage/reports";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

function fmtUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            padding: "64px",
            backgroundColor: "#020617",
            color: "#f8fafc",
            fontFamily: "sans-serif",
          }}
        >
          <div style={{ display: "flex", fontSize: 28, color: "#34d399" }}>
            BurnAudit by Meterline
          </div>
          <div style={{ display: "flex", fontSize: 56, fontWeight: 700, marginTop: 20 }}>
            LLM API Cost &amp; Routing Report
          </div>
        </div>
      ),
      size,
    );
  }

  const { auditSummary } = report;
  const monthlySavings = fmtUsd(auditSummary.totalSavingsWithMeterlineMonthly);
  const annualSavings = fmtUsd(auditSummary.annualSavingsWithMeterline);
  const currentMonthly = fmtUsd(auditSummary.currentMonthlyCost);
  const optimisedMonthly = fmtUsd(auditSummary.optimisedWithMeterlineMonthlyCost);
  const pct =
    auditSummary.currentMonthlyCost > 0
      ? Math.round(
          (auditSummary.totalSavingsWithMeterlineMonthly /
            auditSummary.currentMonthlyCost) *
            100,
        )
      : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundColor: "#020617",
          color: "#f8fafc",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", fontSize: 28, fontWeight: 700, color: "#34d399" }}>
            BurnAudit by Meterline
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 20,
              color: "#94a3b8",
              border: "1px solid #334155",
              borderRadius: 999,
              padding: "8px 18px",
            }}
          >
            {auditSummary.lines.length} workload{" "}
            {auditSummary.lines.length === 1 ? "line" : "lines"} audited
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 26, color: "#94a3b8" }}>
            Potential LLM API Savings
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              gap: 24,
              marginTop: 12,
            }}
          >
            <div style={{ display: "flex", fontSize: 82, fontWeight: 800, color: "#34d399" }}>
              {annualSavings}/yr
            </div>
            <div style={{ display: "flex", fontSize: 34, color: "#e2e8f0" }}>
              ({monthlySavings}/mo · {pct}% cut)
            </div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: 32,
            borderTop: "1px solid #1e293b",
            paddingTop: 28,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 18, color: "#94a3b8" }}>
              Current Spend
            </div>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 700, marginTop: 4 }}>
              {currentMonthly}/mo
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ display: "flex", fontSize: 18, color: "#94a3b8" }}>
              Optimised Spend
            </div>
            <div style={{ display: "flex", fontSize: 32, fontWeight: 700, color: "#34d399", marginTop: 4 }}>
              {optimisedMonthly}/mo
            </div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
