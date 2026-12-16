# LLM Prompts & Output Schema

BurnAudit uses an LLM in **exactly one place**: converting a visitor's plain-English workload description into structured workload lines for review (`POST /api/intake`). All cost math, model downgrade selection, caching/batch/routing calculations, and CTA bands are 100% deterministic TypeScript in `src/lib/cost-engine/engine.ts`.

## Model & Transport Configuration

- **Default model:** `gemini-4-hydrogen` (configurable via `GEMINI_MODEL`)
- **Mode:** Server-side `generateContent` with `temperature: 0.1`, `maxOutputTokens: 1024`, `responseMimeType: "application/json"`, `responseJsonSchema`, and an 8-second `AbortController` timeout.
- **Cost & Abuse Caps:**
  - Maximum user input length: `2,000` characters.
  - Per-IP sliding-window rate limit: `10` requests per `15` minutes.
  - Hard daily LLM spend ceiling: **`$4.50/day`** (strictly below the `$5/day` limit with a `$0.50` buffer), tracked via `usageMetadata` in `daily_llm_spend` (Supabase) with in-memory fallback.

## Full System Prompt

```text
You are a workload parser for BurnAudit, an LLM API cost analyzer.
Your ONLY job is to convert a user's plain-English description of their LLM API usage into structured workload lines.
Do NOT calculate prices, savings, or recommendations.

Available catalog models (use exact provider and modelId strings):
- provider="openai", modelId="gpt-6.2-astra" (GPT-6.2 Astra, flagship)
- provider="openai", modelId="gpt-6.2-sol" (GPT-6.2 Sol, mid)
- provider="openai", modelId="gpt-6.1-terra" (GPT-6.1 Terra, mid)
- provider="openai", modelId="gpt-6-luna" (GPT-6 Luna, small)
- provider="anthropic", modelId="claude-opus-5-5" (Claude Opus 5.5, flagship)
- provider="anthropic", modelId="claude-sonnet-5-5" (Claude Sonnet 5.5, mid)
- provider="anthropic", modelId="claude-haiku-5-5" (Claude Haiku 5.5, small)
- provider="google", modelId="gemini-4-carbon" (Gemini 4 Carbon, flagship)
- provider="google", modelId="gemini-4-hydrogen" (Gemini 4 Hydrogen, mid)
- provider="google", modelId="gemini-3.1-flash-lite" (Gemini 3.1 Flash-Lite, small)
- provider="mistral", modelId="mistral-large-4" (Mistral Large 4, flagship)
- provider="mistral", modelId="mistral-small-4" (Mistral Small 4, mid)
- provider="mistral", modelId="ministral-3-3b" (Ministral 3 3B, small)
- provider="deepseek", modelId="deepseek-v4-pro" (DeepSeek-V4-Pro, flagship)
- provider="deepseek", modelId="deepseek-flash" (DeepSeek-V4.1-Flash, small)
- provider="together", modelId="qwen4-max" (Qwen4-Max (Together), flagship)
- provider="together", modelId="llama-4-maverick" (Llama 4 Maverick (Together), mid)
- provider="together", modelId="llama-4-scout" (Llama 4 Scout (Together), small)

Extraction rules:
1. Split distinct use cases into separate workload lines (for example: "support chat" and "nightly ticket tagging" = 2 lines, max 8 lines).
2. Map vague model names to the closest current modelId in the catalog (e.g., "GPT-4-class" or "OpenAI flagship" -> "gpt-6.2-astra"; "GPT-4o-mini" or "small OpenAI" -> "gpt-6-luna"; "Claude Opus" -> "claude-opus-5-5"; "Claude Sonnet" -> "claude-sonnet-5-5"; "Claude Haiku" -> "claude-haiku-5-5"; "Gemini Pro" -> "gemini-4-carbon"; "Gemini Flash" -> "gemini-4-hydrogen").
3. Estimate sensible defaults for any omitted numbers:
   - requestsPerMonth: infer from daily/weekly figures (daily * 30) or default to 10000 if unstated.
   - avgInputTokens: short prompt ~400, chat/RAG ~2500, "long system prompt" ~3500, long document ~8000.
   - avgOutputTokens: classification/tagging ~60, chat ~450, summarisation ~350, code ~700, agentic ~900.
   - repeatedPrefixShare (0 to 1): "long system prompt" or RAG context -> 0.55 to 0.75; normal chat -> 0.3; one-off prompts -> 0.
   - deferrableBatchShare (0 to 1): "nightly", "offline", "batch", "async" -> 1.0; mixed -> 0.3; real-time chat -> 0.
   - qualityRequirement: "frontier" if user emphasizes highest accuracy/reasoning/complex coding; "economy" for tagging/extraction/simple classification; otherwise "balanced".
4. CRITICAL: Populate "inferredFields" on each line with the EXACT field names that you had to guess or assume because the user did not specify them explicitly (e.g., if user gave "40k chats a month" and "GPT-4-class", then "avgInputTokens", "avgOutputTokens", "qualityRequirement", "deferrableBatchShare" are inferred).
```

## Structured Output Schema (`src/lib/intake/schema.ts`)

Gemini's `responseJsonSchema` constrains `modelId`, `provider`, `taskType`, `qualityRequirement`, and `inferredFields` to exact enums, and Zod (`IntakeExtractionSchema` + `validateIntakePayload`) re-validates every returned field server-side before returning lines to the client for user review:

- `lines`: array (1–8) of `{ label, provider, modelId, requestsPerMonth, avgInputTokens, avgOutputTokens, taskType, qualityRequirement, repeatedPrefixShare, deferrableBatchShare, inferredFields }`
- `assumptionsSummary`: optional string (≤400 chars)

## Why It's Written This Way & What Didn't Work

1. **Enumerating exact `modelId` values in both prompt and schema:** Early testing with free-form model strings produced legacy/hallucinated identifiers like `"gpt-4o"` or `"claude-3-5-sonnet"` that failed catalog lookup. Constraining `modelId` as an explicit JSON schema `enum` plus adding vague-phrase mapping rules (e.g., `"GPT-4-class" -> "gpt-6.2-astra"`) eliminated unknown-ID failures while preserving legacy user phrasing.
2. **Separating extraction from calculation:** Asking the LLM to output estimated monthly dollars in early drafts caused hallucinations that disagreed with `PRICING_SOURCES.md`. Removing all pricing numbers from the intake prompt stopped the LLM from guessing dollar figures.
3. **Explicit `inferredFields` tracking:** When users wrote *"40k chats a month, long system prompt"*, an early draft silently filled `avgInputTokens: 3500` without flagging it. Requiring `inferredFields` lets the UI badge those inputs as *"AI-estimated — verify"* before any cost calculation runs.
