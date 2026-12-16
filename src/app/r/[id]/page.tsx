import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AuditResultsView } from "@/components/AuditResultsView";
import { getPublicReportById } from "@/lib/storage/reports";

function fmtUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    return {
      title: "Report not found — BurnAudit",
    };
  }

  const monthly = fmtUsd(report.auditSummary.totalSavingsWithMeterlineMonthly);
  const annual = fmtUsd(report.auditSummary.annualSavingsWithMeterline);
  const title = `BurnAudit: ${monthly}/mo (${annual}/yr) potential LLM savings`;
  const description = `Optimising ${report.auditSummary.lines.length} LLM workload line(s) cuts monthly spend from ${fmtUsd(
    report.auditSummary.currentMonthlyCost,
  )} to ${fmtUsd(report.auditSummary.optimisedWithMeterlineMonthlyCost)}.`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "article",
      images: [`/r/${id}/opengraph-image`],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`/r/${id}/opengraph-image`],
    },
  };
}

async function ReportContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    notFound();
  }

  return (
    <>
      <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold tracking-wide text-emerald-700 uppercase">
            Public Shareable Audit Report
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
            LLM Workload Cost Breakdown
          </h1>
        </div>
        <p className="text-xs text-slate-500">
          Report ID: <span className="font-mono">{report.id}</span> &middot;
          Personal &amp; company details stripped
        </p>
      </div>

      <AuditResultsView
        audit={report.auditSummary}
        linesInput={report.workloadLines}
        isPublicView
      />
    </>
  );
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight text-slate-950"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-950 font-mono text-xs font-bold text-emerald-400">
              BA
            </span>
            <span>BurnAudit</span>
            <span className="text-xs font-normal text-slate-500">
              by Meterline
            </span>
          </Link>
          <Link
            href="/"
            className="rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Audit your own stack &rarr;
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        <Suspense
          fallback={
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-sm text-slate-600">
              Loading shared BurnAudit report...
            </div>
          }
        >
          <ReportContent params={params} />
        </Suspense>
      </main>
    </div>
  );
}
