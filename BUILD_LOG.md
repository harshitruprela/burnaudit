# Build Log — BurnAudit (Meterline LLM Cost Optimizer)

## Day 1 — 2026-12-11
**Hours worked:** 3
**Shipped today:** Initialized the `burnaudit` Next.js (TypeScript + Tailwind CSS) repository, configured Vitest and `.github/workflows/ci.yml` (lint, typecheck, test, build), researched live December 2026 pricing and public benchmarks across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Together AI), wrote `PRICING_SOURCES.md`, `MODEL_TIERS.md`, and `TESTS.md`, and built + tested the deterministic cost engine (`src/lib/pricing/*`, `src/lib/cost-engine/*`).
**Learned:** Provider pricing in late 2026 has major non-uniform nuances—DeepSeek retired `deepseek-chat`/`deepseek-reasoner` into `deepseek-v4-pro` and `deepseek-flash` with no Batch API discount, Gemini 4 uses implicit caching (95% off above 4,096 tokens) that doesn't stack with batch, and tiny 3B models (`Ministral 3 3B`) must be explicitly marked `unsuitable` for coding/agentic tasks so `"cheapest that works"` never recommends broken downgrades.
**Stuck on:** Checking whether Node 20.18 locally triggers `eslint@10` engine warnings (resolved by pinning Node 22 in GitHub Actions CI), and ensuring `create-next-app` / `npm install` ran with network access outside the sandbox.
**Tomorrow:** Build the Workload Input UI (multi-line editor, localStorage state persistence across reloads) and the Plain-English Intake feature (Gemini structured JSON extraction, Zod schema validation, inferred-field badges, fallback to manual form, and unit tests in `PROMPTS.md` / `src/lib/intake/`).
