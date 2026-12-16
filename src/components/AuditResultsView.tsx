import { PROVIDER_LABELS, TASK_TYPE_LABELS } from "@/lib/pricing/catalog";
import type { WorkloadAuditSummary, WorkloadLineInput } from "@/lib/pricing/types";
import { LeverChart } from "./LeverChart";

interface AuditResultsViewProps {
  audit: WorkloadAuditSummary;
  linesInput: WorkloadLineInput[];
  isPublicView?: boolean;
}

function fmtUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

export function AuditResultsView({
  audit,
  linesInput,
  isPublicView = false,
}: AuditResultsViewProps) {
  const inputById = new Map(linesInput.map((l) => [l.id, l]));
  const savingsPct =
    audit.currentMonthlyCost > 0
      ? Math.round(
          (audit.totalSavingsWithMeterlineMonthly / audit.currentMonthlyCost) *
            100,
        )
      : 0;

  return (
    <div className="space-y-6">
      {/* Headline metrics */}
      <section
        aria-labelledby="headline-metrics"
        className="grid gap-4 sm:grid-cols-3"
      >
        <h2 id="headline-metrics" className="sr-only">
          Cost breakdown headline figures
        </h2>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
            Current monthly spend
          </p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {fmtUsd(audit.currentMonthlyCost)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            At published provider list rates
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
            Optimised monthly spend
          </p>
          <p className="mt-2 font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {fmtUsd(audit.optimisedWithMeterlineMonthlyCost)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {fmtUsd(audit.optimisedListMonthlyCost)}/mo before Meterline 20%
            committed discount
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 shadow-xs">
          <p className="text-xs font-semibold tracking-wide text-emerald-800 uppercase">
            Potential annual savings
          </p>
          <p className="mt-2 font-mono text-3xl font-bold text-emerald-800 tabular-nums">
            {fmtUsd(audit.annualSavingsWithMeterline)}
          </p>
          <p className="mt-1 text-xs font-medium text-emerald-700">
            {fmtUsd(audit.totalSavingsWithMeterlineMonthly)}/mo ({savingsPct}%
            reduction)
          </p>
        </div>
      </section>

      {/* Conditional CTA banner based on savings band */}
      {audit.savingsBand === "high" && (
        <section
          aria-label="Meterline high-savings recommendation"
          className="rounded-xl border-2 border-emerald-600 bg-slate-950 p-6 text-white shadow-sm"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-block rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                High-Impact Workload (&gt;$1,000/mo savings)
              </span>
              <h3 className="mt-2 text-lg font-semibold">
                Capture {fmtUsd(audit.annualSavingsWithMeterline)}/year through
                Meterline without changing provider SDKs
              </h3>
              <p className="mt-1 text-sm text-slate-300">
                Meterline&apos;s routing gateway automates easy-query routing and
                unlocks a flat 20% committed-capacity discount across all six
                providers.
              </p>
            </div>
            {!isPublicView && (
              <a
                href="#save-report"
                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                Book Meterline Review
              </a>
            )}
          </div>
        </section>
      )}

      {audit.savingsBand === "efficient" && (
        <section
          aria-label="Already efficient stack notice"
          className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-slate-900"
        >
          <h3 className="text-base font-semibold text-amber-950">
            Your setup is already lean (under $50/mo in savings)
          </h3>
          <p className="mt-1 text-sm text-amber-900">
            We won&apos;t invent fake savings—you are already close to the
            cheapest models that fit your workload.{" "}
            {!isPublicView &&
              'Save your stack below for "tell me when prices drop for my stack" alerts.'}
          </p>
        </section>
      )}

      {/* Lever Waterfall Chart */}
      <LeverChart
        levers={audit.totalLevers}
        currentMonthlyCost={audit.currentMonthlyCost}
      />

      {/* Per-line Breakdown & Top 3 Options */}
      <section aria-labelledby="per-line-heading" className="space-y-4">
        <h3
          id="per-line-heading"
          className="text-lg font-semibold text-slate-900"
        >
          Per-workload breakdown
        </h3>

        {audit.lines.map((line) => {
          const rawInput = inputById.get(line.lineId);
          return (
            <article
              key={line.lineId}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
            >
              <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-base font-semibold text-slate-900">
                      {line.label}
                    </h4>
                    {rawInput && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {TASK_TYPE_LABELS[rawInput.taskType]}
                      </span>
                    )}
                    {rawInput && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                        {rawInput.requestsPerMonth.toLocaleString("en-US")}{" "}
                        req/mo
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-slate-700">
                    <span className="font-medium text-slate-900">
                      {line.currentModel.name}
                    </span>{" "}
                    ({fmtUsd(line.currentMonthlyCost)}/mo) &rarr;{" "}
                    <span className="font-semibold text-emerald-700">
                      {line.recommendedModel.name}
                    </span>
                    {line.routerModel
                      ? ` + ${Math.round(line.assumedRoutingEasyShare * 100)}% routed to ${line.routerModel.name}`
                      : ""}{" "}
                    ({fmtUsd(line.optimisedWithMeterlineCost)}/mo with
                    Meterline)
                  </p>
                  <p className="mt-1.5 text-sm text-slate-600">{line.reason}</p>
                </div>

                <div className="shrink-0 text-left sm:text-right">
                  <p className="text-xs font-medium text-slate-500 uppercase">
                    Line savings
                  </p>
                  <p className="font-mono text-xl font-bold text-emerald-700 tabular-nums">
                    {fmtUsd(line.totalSavingsWithMeterlineMonthly)}/mo
                  </p>
                  <p className="font-mono text-xs text-slate-500">
                    {fmtUsd(line.annualSavingsWithMeterline)}/yr
                  </p>
                </div>
              </div>

              {line.leverNotes.length > 0 && (
                <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-600">
                  {line.leverNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              )}

              {/* Top 3 model comparison */}
              <div className="mt-5">
                <h5 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                  Top 3 eligible model options for this line
                </h5>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2 pr-3 font-medium">Model</th>
                        <th className="py-2 pr-3 font-medium">Tier</th>
                        <th className="py-2 pr-3 font-medium">List Cost/mo</th>
                        <th className="py-2 font-medium">Trade-off</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {line.topThreeOptions.map((opt) => (
                        <tr key={opt.modelId}>
                          <td className="py-2.5 pr-3 font-medium text-slate-900">
                            {opt.modelName}
                            <span className="block text-xs font-normal text-slate-500">
                              {PROVIDER_LABELS[opt.provider]}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3">
                            <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 capitalize">
                              {opt.qualityTier}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 font-mono font-medium text-slate-900 tabular-nums">
                            {fmtUsd(opt.monthlyListCost)}
                          </td>
                          <td className="py-2.5 text-xs text-slate-600">
                            {opt.tradeOff}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
