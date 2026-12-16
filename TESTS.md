# Automated Tests

Run the full test suite and CI checks locally:

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

## Test Inventory (11 Automated Tests)

### 1. Cost Engine (`src/lib/cost-engine/engine.test.ts` — 7 tests)
- **Baseline monthly cost accuracy:** Verifies exact token multiplication (`requests * tokens / 1M * listPrice`) against OpenAI `GPT-6.2 Astra` rates.
- **Non-double-counting & conservation invariant:** Proves caching, batch, routing, and Meterline discounts apply sequentially on the remaining spend after model replacement, and asserts `currentMonthlyCost - sum(allLevers) === optimisedWithMeterlineCost`.
- **Frontier quality lock:** Confirms `"must stay frontier"` prevents downgrades below `frontier`-rated models and sets `routing = 0`.
- **Unsuitable small-model guardrail:** Verifies tiny edge models (`Ministral 3 3B`, `Llama 4 Scout`) marked `unsuitable` for coding are never recommended even under `"cheapest that works"`.
- **Prompt caching prefix threshold:** Verifies caching returns `$0` when repeated prefix tokens are below the provider's minimum cacheable token floor.
- **Provider batch & non-stacking rules:** Confirms DeepSeek yields `$0` batch savings and non-stacking providers (Google Gemini) never increase cost when caching and batch overlap.
- **Multi-line aggregation & CTA band classification:** Tests multi-line totals and validates `"high"` (`>=$1,000/mo`) vs. `"efficient"` (`<$50/mo`) classification.

### 2. LLM Intake Validation & Guardrails (`src/lib/intake/schema.test.ts` — 4 tests)
- **Valid structured output & inferred-field tracking:** Confirms valid multi-line Gemini JSON passes `validateIntakePayload` and preserves `inferredFields` badges.
- **Hallucinated model & out-of-range rejection:** Verifies unknown `modelId` strings, negative volumes, and out-of-bounds shares (`> 1.0`) are rejected so invalid AI output triggers fallback.
- **Malformed JSON & timeout fallback:** Mocks Gemini returning invalid JSON and `AbortError` timeouts, proving `extractWorkloadWithGemini` returns `{ ok: false, fallbackToManual: true }` cleanly.
- **Hard daily spend cap enforcement:** Exhausts the `$4.50/day` ledger and asserts subsequent calls short-circuit without invoking `fetch`, falling back to manual mode.
