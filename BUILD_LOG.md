# Build Log — BurnAudit (Meterline LLM Cost Optimizer)

## Day 1 — 2026-12-11
**Hours worked:** 3
**Shipped today:** Initialized the `burnaudit` Next.js (TypeScript + Tailwind CSS) repository, configured Vitest and `.github/workflows/ci.yml` (lint, typecheck, test, build), researched live December 2026 pricing and public benchmarks across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Together AI), wrote `PRICING_SOURCES.md`, `MODEL_TIERS.md`, and `TESTS.md`, and built + tested the deterministic cost engine (`src/lib/pricing/*`, `src/lib/cost-engine/*`).
**Learned:** Provider pricing in late 2026 has major non-uniform nuances—DeepSeek retired `deepseek-chat`/`deepseek-reasoner` into `deepseek-v4-pro` and `deepseek-flash` with no Batch API discount, Gemini 4 uses implicit caching (95% off above 4,096 tokens) that doesn't stack with batch, and tiny 3B models (`Ministral 3 3B`) must be explicitly marked `unsuitable` for coding/agentic tasks so `"cheapest that works"` never recommends broken downgrades.
**Stuck on:** Checking whether Node 20.18 locally triggers `eslint@10` engine warnings (resolved by pinning Node 22 in GitHub Actions CI), and configuring `vitest.config.mts` to resolve ESM loading cleanly.
**Tomorrow:** Push repository to GitHub and begin building the plain-English intake and UI.

## Day 2 — 2026-12-12
**Hours worked:** 0
**Shipped today:** Took the day off from coding due to college/personal schedule.
**Learned:** Leaving time between sessions highlighted the need to keep the build tightly scoped around the 6 required MVP features.
**Stuck on:** None.
**Tomorrow:** Resume build work.

## Day 3 — 2026-12-13
**Hours worked:** 0
**Shipped today:** No code shipped; paused during weekend schedule.
**Learned:** Need to verify CI passes cleanly on GitHub once pushed and allocate time for customer calls.
**Stuck on:** None.
**Tomorrow:** Continue planning intake prompts and Supabase schema.

## Day 4 — 2026-12-14
**Hours worked:** 0
**Shipped today:** No commits pushed; reviewed pricing sources and outlined GTM/unit economics assumptions offline.
**Learned:** Unit economics for a lead-gen tool hinge heavily on targeting Series A/B teams spending >$5k/mo rather than hobbyists.
**Stuck on:** None.
**Tomorrow:** Push repo to GitHub and check CI.

## Day 5 — 2026-12-15
**Hours worked:** 0
**Shipped today:** No commits pushed; prepared Resend/Supabase/Gemini account checklist for final integration day.
**Learned:** Keeping the cost engine isolated from AI intake makes full end-to-end integration straightforward in one focused sprint.
**Stuck on:** None.
**Tomorrow:** Push to GitHub, fix any CI issues, ship remaining MVP features (intake, UI, Supabase, Resend, OG route), and finish docs.

## Day 6 — 2026-12-16
**Hours worked:** 7
**Shipped today:** Pushed `burnaudit` to GitHub, diagnosed and fixed the clean-checkout CI `typecheck` failure (`next typegen && tsc --noEmit` + removing generated `LayoutProps<"/">`), built the Gemini plain-English intake (`POST /api/intake`) with Zod validation, IP rate limiting, and `$4.50/day` hard spend cap, built the Supabase + Resend report & lead-capture pipeline (`POST /api/reports`), dynamic `/r/[id]` + `next/og` image route, the full accessible UI (`WorkloadAuditor`, `AuditResultsView`, `LeverChart`, FAQ), 4 intake/guardrail tests (11 total passing), and completed `ARCHITECTURE.md`, `README.md`, `PROMPTS.md`, `RETRO.md`, `GTM.md`, `UNIT_ECONOMICS.md`, `LANDING_COPY.md`, and `METRICS.md`.
**Learned:** Next.js 16's generated `LayoutProps<"/">` breaks standalone `tsc --noEmit` in CI before `next build` runs, and server-side recomputation on `POST /api/reports` is essential so public `/r/[id]` OG cards can never be spoofed by client requests.
**Stuck on:** Waiting on external customer interview notes (`CUSTOMER_CONVERSATIONS.md`) and live Vercel/Supabase/Resend deployment verification with production API keys.
**Tomorrow:** Complete live Vercel deployment, capture Lighthouse mobile scores + 3 screenshots + demo video, and record final real customer conversation notes before submitting.
