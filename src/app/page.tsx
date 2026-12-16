import { WorkloadAuditor } from "@/components/WorkloadAuditor";

const FAQS = [
  {
    q: "Is my data stored?",
    a: "Nothing is stored while you edit or calculate costs—workload lines live in your browser's localStorage. Only if you click Save or Create Public Link do we store the workload numbers and savings breakdown (with email and company name stripped from the public URL).",
  },
  {
    q: "How accurate is this?",
    a: "Every list price, cache hit/write rate, and batch discount comes directly from official provider pricing pages checked on December 11, 2026 (documented in PRICING_SOURCES.md). Cost math is 100% deterministic—no AI guesses numbers.",
  },
  {
    q: "Do you double-count caching, batch, and downgrade savings?",
    a: "No. Levers run sequentially: model right-sizing first, then prompt caching on the recommended model, then batch pricing on remaining deferrable requests, then easy-request routing, and finally Meterline's 20% committed-capacity discount.",
  },
  {
    q: "What if the AI intake fails or misreads my prompt?",
    a: "Every AI-inferred field is highlighted for your review before any calculation runs, and if the AI service times out, hits its daily cap, or returns invalid output, BurnAudit falls back cleanly to the manual workload builder.",
  },
  {
    q: "How does Meterline's 20% discount work?",
    a: "Meterline aggregates committed API capacity across customers and pairs it with a routing gateway. For qualifying high-volume teams, that adds a flat 20% reduction on top of list-price optimisations.",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2 font-semibold tracking-tight text-slate-950">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-slate-950 font-mono text-xs font-bold text-emerald-400">
              BA
            </span>
            <span>BurnAudit</span>
            <span className="text-xs font-normal text-slate-500">
              by Meterline
            </span>
          </div>
          <a
            href="#auditor"
            className="rounded-lg bg-slate-950 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Audit my LLM spend
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Hero */}
        <section aria-labelledby="hero-heading" className="mb-10">
          <p className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
            6 providers &middot; 18 models &middot; Zero login required
          </p>
          <h1
            id="hero-heading"
            className="mt-4 max-w-2xl text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl"
          >
            Cut your LLM API bill without rewriting your app.
          </h1>
          <p className="mt-4 max-w-2xl text-base text-slate-600 sm:text-lg">
            Describe your models and monthly volume in plain English. Get an
            exact savings breakdown across six providers in sixty seconds.
          </p>

          {/* Mocked Social Proof Block (explicitly labeled as mocked per brief) */}
          <div className="mt-6 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-3">
            <div>
              <p className="font-mono text-lg font-bold text-slate-950">
                $3,420/mo
              </p>
              <p className="text-xs text-slate-600">
                Sample savings for a 40k-chat + 200k-tag SaaS stack{" "}
                <span className="text-slate-400">(mocked sample)</span>
              </p>
            </div>
            <div>
              <p className="font-mono text-lg font-bold text-slate-950">
                54%–78%
              </p>
              <p className="text-xs text-slate-600">
                Typical waste when classification runs on frontier models{" "}
                <span className="text-slate-400">(mocked sample)</span>
              </p>
            </div>
            <div>
              <p className="font-mono text-lg font-bold text-slate-950">
                60 sec
              </p>
              <p className="text-xs text-slate-600">
                From plain-English paste to shareable savings URL
              </p>
            </div>
          </div>
        </section>

        {/* Interactive Auditor */}
        <WorkloadAuditor />

        {/* FAQ */}
        <section aria-labelledby="faq-heading" className="mt-14">
          <h2
            id="faq-heading"
            className="text-xl font-bold tracking-tight text-slate-950"
          >
            Frequently asked questions
          </h2>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            {FAQS.map((item) => (
              <div
                key={item.q}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <dt className="text-sm font-semibold text-slate-950">
                  {item.q}
                </dt>
                <dd className="mt-2 text-sm text-slate-600">{item.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="mt-14 border-t border-slate-200 bg-white py-6">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            BurnAudit by Meterline (fictional company assignment build).
            Pricing verified 2026-12-11.
          </p>
          <p>Deterministic engine · Zero secrets in client bundle</p>
        </div>
      </footer>
    </div>
  );
}
