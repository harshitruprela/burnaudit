# Automated Tests

Run all automated tests with:

```bash
npm test
```

Individual checks run in CI (`.github/workflows/ci.yml`):

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Test Inventory

### Cost Engine (`src/lib/cost-engine/engine.test.ts`)
7 tests covering deterministic pricing math, lever ordering, and quality guardrails:

1. **Exact baseline spend calculation** — verifies raw monthly spend (`requests * tokens / 1M * listPrice`) against published OpenAI `GPT-6.2 Astra` rates.
2. **Non-double-counting & conservation law** — proves caching, batch, routing, and Meterline discounts apply sequentially on the remaining spend after model downgrade (never on the replaced flagship price), and that `currentMonthlyCost - sum(all levers) === optimisedWithMeterlineCost`.
3. **Quality floor enforcement (`must stay frontier`)** — confirms frontier-locked agentic workloads never downgrade below `frontier`-rated models and skip economy routing (`routing === 0`).
4. **Unsuitable small-model guardrail** — verifies tiny edge models (`Ministral 3 3B`, `Llama 4 Scout`) marked `unsuitable` for code generation are excluded even under `"cheapest that works"`.
5. **Prompt caching minimum prefix threshold** — ensures caching yields `$0` when repeated prefix tokens fall below the provider's minimum cacheable token floor (e.g., 1,024 tokens).
6. **Provider-specific batch & non-stacking rules** — verifies DeepSeek produces `$0` batch savings (no published Batch API discount) and non-stacking providers (Google Gemini) never increase cost when batch and caching overlap.
7. **Multi-line aggregation & savings-band classification** — tests multi-line summation and verifies `"high"` (`>=$1,000/mo`) vs. `"efficient"` (`<$50/mo`) CTA classification.

*(LLM plain-English intake schema validation and fallback tests will be added in `src/lib/intake/schema.test.ts` on Day 2.)*
