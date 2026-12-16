import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DAILY_LLM_SPEND_CAP_USD,
  recordLlmSpendUsd,
  resetSpendLedgerForTests,
} from "../security/rate-limit";
import { extractWorkloadWithGemini } from "./prompt";
import { validateIntakePayload } from "./schema";

describe("intake schema & Gemini fallback", () => {
  beforeEach(() => {
    resetSpendLedgerForTests();
  });

  it("accepts valid structured LLM output and preserves inferredFields markers", () => {
    const payload = {
      lines: [
        {
          label: "Support Bot",
          provider: "openai",
          modelId: "gpt-6.2-astra",
          requestsPerMonth: 40000,
          avgInputTokens: 3500,
          avgOutputTokens: 450,
          taskType: "chat",
          qualityRequirement: "balanced",
          repeatedPrefixShare: 0.65,
          deferrableBatchShare: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens", "qualityRequirement"],
        },
        {
          label: "Nightly Ticket Tagging",
          provider: "openai",
          modelId: "gpt-6.2-sol",
          requestsPerMonth: 200000,
          avgInputTokens: 500,
          avgOutputTokens: 60,
          taskType: "classification",
          qualityRequirement: "economy",
          repeatedPrefixShare: 0.2,
          deferrableBatchShare: 1.0,
          inferredFields: ["avgInputTokens", "avgOutputTokens"],
        },
      ],
      assumptionsSummary: "Inferred token counts from typical chat and tagging lengths.",
    };

    const validated = validateIntakePayload(payload);
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.lines).toHaveLength(2);
      expect(validated.lines[0].inferredFields).toContain("avgInputTokens");
      expect(validated.lines[1].deferrableBatchShare).toBe(1);
    }
  });

  it("rejects hallucinated model IDs and out-of-range fields so invalid LLM JSON falls back safely", () => {
    const hallucinated = validateIntakePayload({
      lines: [
        {
          label: "Bot",
          provider: "openai",
          modelId: "gpt-99-imaginary",
          requestsPerMonth: 1000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "balanced",
          repeatedPrefixShare: 0.3,
          deferrableBatchShare: 0,
          inferredFields: [],
        },
      ],
    });
    expect(hallucinated.ok).toBe(false);

    const negativeVolume = validateIntakePayload({
      lines: [
        {
          label: "Bot",
          provider: "openai",
          modelId: "gpt-6.2-astra",
          requestsPerMonth: -500,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "balanced",
          repeatedPrefixShare: 1.5,
          deferrableBatchShare: 0,
          inferredFields: [],
        },
      ],
    });
    expect(negativeVolume.ok).toBe(false);
  });

  it("falls back to manual form when Gemini returns malformed JSON or times out", async () => {
    const badJsonFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: "{not valid json" }] } }],
        }),
        { status: 200 },
      ),
    );

    const badRes = await extractWorkloadWithGemini("40k chats on GPT-4", {
      apiKey: "test-key",
      fetchImpl: badJsonFetch as unknown as typeof fetch,
    });
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) {
      expect(badRes.fallbackToManual).toBe(true);
      expect(badRes.code).toBe("INVALID_OUTPUT");
    }

    const abortFetch = vi.fn().mockRejectedValue(
      Object.assign(new Error("The operation was aborted"), { name: "AbortError" }),
    );
    const timeoutRes = await extractWorkloadWithGemini("40k chats on GPT-4", {
      apiKey: "test-key",
      fetchImpl: abortFetch as unknown as typeof fetch,
    });
    expect(timeoutRes.ok).toBe(false);
    if (!timeoutRes.ok) {
      expect(timeoutRes.fallbackToManual).toBe(true);
      expect(timeoutRes.code).toBe("TIMEOUT");
    }
  });

  it("blocks LLM calls and falls back to manual form once the daily $4.50 spend cap is reached", async () => {
    await recordLlmSpendUsd(DAILY_LLM_SPEND_CAP_USD);
    const fetchSpy = vi.fn();

    const capped = await extractWorkloadWithGemini("200k classification jobs", {
      apiKey: "test-key",
      fetchImpl: fetchSpy as unknown as typeof fetch,
    });

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(capped.ok).toBe(false);
    if (!capped.ok) {
      expect(capped.fallbackToManual).toBe(true);
      expect(capped.code).toBe("SPEND_CAP_REACHED");
    }
  });
});
