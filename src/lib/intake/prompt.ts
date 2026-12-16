import { MODEL_CATALOG } from "../pricing/catalog";
import {
  DAILY_LLM_SPEND_CAP_USD,
  getDailyLlmSpendUsd,
  recordLlmSpendUsd,
} from "../security/rate-limit";
import {
  type ExtractedWorkloadLine,
  INTAKE_MAX_CHARS,
  validateIntakePayload,
} from "./schema";

export const DEFAULT_GEMINI_MODEL =
  process.env.GEMINI_MODEL || "gemini-4-hydrogen";

// Worst-case cost estimation rates per 1M tokens for Gemini 4 Hydrogen ($1.50/$7.50)
const GEMINI_INPUT_USD_PER_1M = 1.5;
const GEMINI_OUTPUT_USD_PER_1M = 7.5;
const ESTIMATED_MAX_CALL_COST_USD = 0.012;
const GEMINI_TIMEOUT_MS = 8000;

const CATALOG_SUMMARY = MODEL_CATALOG.map(
  (m) => `- provider="${m.provider}", modelId="${m.id}" (${m.name}, ${m.scale})`,
).join("\n");

export const INTAKE_SYSTEM_PROMPT = `You are a workload parser for BurnAudit, an LLM API cost analyzer.
Your ONLY job is to convert a user's plain-English description of their LLM API usage into structured workload lines.
Do NOT calculate prices, savings, or recommendations.

Available catalog models (use exact provider and modelId strings):
${CATALOG_SUMMARY}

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
4. CRITICAL: Populate "inferredFields" on each line with the EXACT field names that you had to guess or assume because the user did not specify them explicitly (e.g., if user gave "40k chats a month" and "GPT-4-class", then "avgInputTokens", "avgOutputTokens", "qualityRequirement", "deferrableBatchShare" are inferred).`;

export const GEMINI_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    lines: {
      type: "array",
      minItems: 1,
      maxItems: 8,
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          provider: {
            type: "string",
            enum: [
              "openai",
              "anthropic",
              "google",
              "mistral",
              "deepseek",
              "together",
            ],
          },
          modelId: {
            type: "string",
            enum: MODEL_CATALOG.map((m) => m.id),
          },
          requestsPerMonth: { type: "number" },
          avgInputTokens: { type: "integer" },
          avgOutputTokens: { type: "integer" },
          taskType: {
            type: "string",
            enum: [
              "chat",
              "classification",
              "summarisation",
              "code",
              "rag",
              "agentic",
            ],
          },
          qualityRequirement: {
            type: "string",
            enum: ["frontier", "balanced", "economy"],
          },
          repeatedPrefixShare: { type: "number" },
          deferrableBatchShare: { type: "number" },
          inferredFields: {
            type: "array",
            items: {
              type: "string",
              enum: [
                "label",
                "provider",
                "modelId",
                "requestsPerMonth",
                "avgInputTokens",
                "avgOutputTokens",
                "taskType",
                "qualityRequirement",
                "repeatedPrefixShare",
                "deferrableBatchShare",
              ],
            },
          },
        },
        required: [
          "label",
          "provider",
          "modelId",
          "requestsPerMonth",
          "avgInputTokens",
          "avgOutputTokens",
          "taskType",
          "qualityRequirement",
          "repeatedPrefixShare",
          "deferrableBatchShare",
          "inferredFields",
        ],
      },
    },
    assumptionsSummary: { type: "string" },
  },
  required: ["lines"],
};

export type IntakeExtractResult =
  | {
      ok: true;
      lines: ExtractedWorkloadLine[];
      assumptionsSummary: string;
      modelUsed: string;
    }
  | {
      ok: false;
      fallbackToManual: true;
      code:
        | "INPUT_TOO_LONG"
        | "SPEND_CAP_REACHED"
        | "AI_UNCONFIGURED"
        | "TIMEOUT"
        | "UPSTREAM_ERROR"
        | "INVALID_OUTPUT";
      message: string;
    };

export async function extractWorkloadWithGemini(
  description: string,
  options?: {
    fetchImpl?: typeof fetch;
    apiKey?: string;
    model?: string;
    timeoutMs?: number;
  },
): Promise<IntakeExtractResult> {
  const trimmed = description.trim();
  if (!trimmed) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "INVALID_OUTPUT",
      message: "Please enter a short description or fill in the manual form below.",
    };
  }
  if (trimmed.length > INTAKE_MAX_CHARS) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "INPUT_TOO_LONG",
      message: `Description exceeds the ${INTAKE_MAX_CHARS}-character limit. Shorten it or enter lines manually below.`,
    };
  }

  const spentToday = await getDailyLlmSpendUsd();
  if (spentToday + ESTIMATED_MAX_CALL_COST_USD > DAILY_LLM_SPEND_CAP_USD) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "SPEND_CAP_REACHED",
      message:
        "Daily AI intake budget reached for today. Please use the manual workload builder below—all cost calculations still work identically.",
    };
  }

  const apiKey = options?.apiKey ?? process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      ok: false,
      fallbackToManual: true,
      code: "AI_UNCONFIGURED",
      message:
        "AI intake is currently offline. Fill in your workload lines using the manual form below.",
    };
  }

  const model = options?.model ?? DEFAULT_GEMINI_MODEL;
  const fetchImpl = options?.fetchImpl ?? fetch;
  const timeoutMs = options?.timeoutMs ?? GEMINI_TIMEOUT_MS;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model,
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const response = await fetchImpl(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: INTAKE_SYSTEM_PROMPT }],
        },
        contents: [
          {
            role: "user",
            parts: [{ text: trimmed }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 1024,
          responseMimeType: "application/json",
          responseJsonSchema: GEMINI_RESPONSE_JSON_SCHEMA,
        },
      }),
    });

    if (!response.ok) {
      return {
        ok: false,
        fallbackToManual: true,
        code: "UPSTREAM_ERROR",
        message:
          "AI intake could not reach the parser right now. Switched to the manual workload form below.",
      };
    }

    const body = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };

    const promptTokens = body.usageMetadata?.promptTokenCount ?? 900;
    const outputTokens = body.usageMetadata?.candidatesTokenCount ?? 350;
    const callUsd =
      (promptTokens / 1_000_000) * GEMINI_INPUT_USD_PER_1M +
      (outputTokens / 1_000_000) * GEMINI_OUTPUT_USD_PER_1M;
    await recordLlmSpendUsd(callUsd);

    const text = body.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      return {
        ok: false,
        fallbackToManual: true,
        code: "INVALID_OUTPUT",
        message:
          "AI intake returned an empty response. Please enter your workload manually below.",
      };
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(text);
    } catch {
      return {
        ok: false,
        fallbackToManual: true,
        code: "INVALID_OUTPUT",
        message:
          "AI intake returned malformed JSON. Please review or enter your workload manually below.",
      };
    }

    const validated = validateIntakePayload(parsedJson);
    if (!validated.ok) {
      return {
        ok: false,
        fallbackToManual: true,
        code: "INVALID_OUTPUT",
        message: `${validated.error} Switched to the manual workload form below.`,
      };
    }

    return {
      ok: true,
      lines: validated.lines,
      assumptionsSummary: validated.assumptionsSummary,
      modelUsed: model,
    };
  } catch (err) {
    const isAbort =
      err instanceof Error &&
      (err.name === "AbortError" || err.message.toLowerCase().includes("abort"));
    return {
      ok: false,
      fallbackToManual: true,
      code: isAbort ? "TIMEOUT" : "UPSTREAM_ERROR",
      message: isAbort
        ? "AI intake timed out after 8 seconds. Please use the manual workload form below."
        : "AI intake encountered an unexpected error. Please use the manual workload form below.",
    };
  } finally {
    clearTimeout(timer);
  }
}
