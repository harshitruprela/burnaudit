import type { LeverBreakdown } from "@/lib/pricing/types";

interface LeverChartProps {
  levers: LeverBreakdown;
  currentMonthlyCost: number;
}

const LEVER_META: Array<{
  key: keyof LeverBreakdown;
  label: string;
  description: string;
  barClass: string;
}> = [
  {
    key: "downgrade",
    label: "1. Model right-sizing",
    description: "Cheapest model meeting your task quality bar",
    barClass: "bg-emerald-600",
  },
  {
    key: "caching",
    label: "2. Prompt caching",
    description: "Evaluated on the recommended model (never double-counted)",
    barClass: "bg-teal-600",
  },
  {
    key: "batch",
    label: "3. Batch API (24h)",
    description: "50% off deferrable async traffic where supported",
    barClass: "bg-sky-600",
  },
  {
    key: "routing",
    label: "4. Intelligent routing",
    description: "Task-specific share of easy requests sent to an economy tier",
    barClass: "bg-indigo-600",
  },
  {
    key: "meterline",
    label: "5. Meterline committed capacity",
    description: "Flat 20% discount off remaining optimised list spend",
    barClass: "bg-slate-900",
  },
];

function fmtUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value >= 100 ? 0 : 2,
  }).format(value);
}

export function LeverChart({ levers, currentMonthlyCost }: LeverChartProps) {
  const maxLever = Math.max(
    1,
    levers.downgrade,
    levers.caching,
    levers.batch,
    levers.routing,
    levers.meterline,
  );
  const totalSavings =
    levers.downgrade +
    levers.caching +
    levers.batch +
    levers.routing +
    levers.meterline;

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <div>
          <h3
            id="lever-chart-heading"
            className="text-base font-semibold text-slate-900"
          >
            Monthly savings by optimisation lever
          </h3>
          <p className="text-sm text-slate-600">
            Applied sequentially in order so each dollar is counted once.
          </p>
        </div>
        <p className="font-mono text-sm font-medium text-emerald-700">
          Total: {fmtUsd(totalSavings)}/mo (
          {currentMonthlyCost > 0
            ? `${Math.round((totalSavings / currentMonthlyCost) * 100)}%`
            : "0%"}
          )
        </p>
      </div>

      <div
        className="mt-5 space-y-4"
        role="img"
        aria-label={`Savings waterfall totalling ${fmtUsd(totalSavings)} per month`}
      >
        {LEVER_META.map((item) => {
          const amount = levers[item.key];
          const widthPct =
            amount > 0 ? Math.max(3, Math.round((amount / maxLever) * 100)) : 0;

          return (
            <div key={item.key} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-4 text-sm">
                <div>
                  <span className="font-medium text-slate-900">
                    {item.label}
                  </span>
                  <span className="ml-2 hidden text-xs text-slate-500 sm:inline">
                    {item.description}
                  </span>
                </div>
                <span className="shrink-0 font-mono font-semibold text-slate-900 tabular-nums">
                  {fmtUsd(amount)}/mo
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                {widthPct > 0 && (
                  <div
                    className={`h-full rounded-full transition-all ${item.barClass}`}
                    style={{ width: `${widthPct}%` }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
