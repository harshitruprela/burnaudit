# Architecture — BurnAudit

## System Diagram

```mermaid
flowchart TD
  U["Visitor Browser (Next.js Client)"] -->|"1. Plain-English text (<=2,000 chars)"| API_IN["POST /api/intake (Next.js Route Handler)"]
  U -->|"Local draft auto-save"| LS["browser localStorage"]

  API_IN -->|"IP rate limit + $4.50/day cap check"| RL["Rate Limiter & Daily Spend Ledger"]
  RL -->|"Allowed"| GEM["Google Gemini API (gemini-4-hydrogen, 8s timeout)"]
  GEM -->|"Structured JSON"| ZOD["Zod Schema + Catalog Validator"]
  ZOD -->|"Valid lines + inferredFields"| U
  ZOD -->|"Invalid / Timeout / Cap Hit"| FB["Fallback Signal -> Manual Form"]

  U -->|"2. User reviews/edits lines & clicks Calculate"| ENG["Deterministic Cost Engine (TS)"]
  ENG -->|"3. Instant audit + waterfall + top-3 options"| U

  U -->|"4. Optional post-results Save / Share"| API_REP["POST /api/reports"]
  API_REP -->|"Re-computes audit server-side"| ENG
  API_REP -->|"Stores public report + private lead"| SUPA[("Supabase Postgres")]
  API_REP -->|"Sends report link email"| RES["Resend Transactional Email"]

  SHARE["Social / Slack / X Link Preview"] -->|"GET /r/[id]"| PUB["Public Report SSR Page (PII stripped)"]
  SHARE -->|"GET /r/[id]/opengraph-image"| OG["Dynamic OG Image (next/og)"]
  PUB --> SUPA
  OG --> SUPA
```

## Data Flow: Plain-English Input to Final Report

1. **Optional AI Extraction (`POST /api/intake`):**
   - Visitor enters free-text workload description (`<= 2,000` characters).
   - Server checks sliding-window IP rate limit (`10` req / `15` min) and global daily LLM spend (`<= $4.50/day`).
   - Gemini returns JSON constrained by `responseJsonSchema`, then server-side Zod (`IntakeExtractionSchema`) validates every `modelId`, numeric bound, and `inferredFields` tag.
   - Any failure, timeout (`8s`), or cap breach returns `{ fallbackToManual: true }` cleanly.
2. **Human Review & Persistence (`WorkloadAuditor.tsx`):**
   - Extracted lines populate the multi-line editor with `AI-estimated` badges on inferred fields.
   - Nothing is calculated until the user reviews/edits and clicks **Calculate exact savings**.
   - Form edits persist in `localStorage` across page reloads.
3. **Deterministic Cost Engine (`src/lib/cost-engine/engine.ts`):**
   - Pure TypeScript computes sequential levers with zero double-counting:
     1. Baseline list spend (`currentModel`)
     2. Model right-sizing (`recommendedModel` meeting task quality tier)
     3. Prompt caching (evaluated on `recommendedModel`, respecting provider min-prefix tokens)
     4. Batch pricing (only on `deferrableBatchShare` and respecting provider batch/cache stacking rules)
     5. Intelligent routing (only when `qualityRequirement !== "frontier"` and above `economy` tier)
     6. Meterline flat `20%` committed capacity discount on remaining optimised list spend.
4. **Save, Email & Public Sharing (`POST /api/reports`, `/r/[id]`):**
   - Server re-runs `evaluateWorkload(lines)` so clients cannot tamper with savings numbers before saving.
   - Public `/r/[id]` queries only `id, created_at, workload_lines, audit_summary` (email, company name, and role are never fetched or serialized on public routes).
   - `/r/[id]/opengraph-image` generates a dynamic `1200x630` PNG card via `next/og`.

## Stack Choice Justification

- **Next.js (App Router) + TypeScript:** Single codebase for SSR shareable `/r/[id]` pages, server-only API routes (zero secrets in client bundle), native `next/og` image generation, and strict type sharing between cost engine, Zod schemas, and UI.
- **Tailwind CSS + system fonts + custom SVG/CSS bars:** Keeps client JS minimal (critical for mobile Lighthouse Performance `>= 85`) without heavy charting libraries or external font-blocking FCP.
- **Supabase (Postgres):** Relational storage separating public `reports` from private `leads` and `daily_llm_spend` under RLS.
- **Resend:** Reliable transactional email delivery with minimal SDK footprint.
- **Google Gemini (`gemini-4-hydrogen`):** Low-cost structured JSON extraction (`responseJsonSchema`) with fast latency and simple REST transport.

## Bounding LLM Cost & Latency

- **Input length cap:** `2,000` characters enforced both client-side and server-side (`400` on exceed).
- **Token & determinism bounds:** `maxOutputTokens: 1024`, `temperature: 0.1`. Worst-case single request cost is `< $0.012`.
- **Timeout:** `AbortController` aborts Gemini requests after `8,000 ms`, falling back immediately to the manual form.
- **Rate limit + hard daily ceiling:** `10` requests / `15` min per IP, plus a shared daily ledger (`daily_llm_spend`) capped at **`$4.50/day`** (strictly below the `$5/day` limit). Once hit, `/api/intake` short-circuits before making any upstream API call.

## Scaling to 10,000 Reports per Day

At 10,000 reports/day (~`7` reports/min average, ~`35–50` req/min peak):
1. **Distributed rate limiting:** Move sliding-window IP rate limits from per-instance memory (`Map`) to **Upstash Redis** (`@upstash/ratelimit`) so limits hold consistently across serverless edge isolates.
2. **Atomic DB spend counter:** Replace read-then-upsert on `daily_llm_spend` with an atomic Postgres RPC (`increment_daily_spend(day, delta, cap)`) returning whether the budget remains open under concurrent writes.
3. **Cached public reports & OG images:** Add `Cache-Control: public, s-maxage=86400, stale-while-revalidate` on `/r/[id]` and `/r/[id]/opengraph-image` (reports are immutable once generated) backed by Vercel Edge CDN.
4. **Async email queue:** Offload Resend email sends to a background queue (Inngest / Upstash QStash) so `POST /api/reports` returns the share URL in `<50 ms` without waiting on SMTP/API round-trips.
5. **Automated catalog sync:** Move `MODEL_CATALOG` from static TypeScript into a versioned Postgres/Edge Config snapshot updated via weekly CI price checks with diff alerts.
