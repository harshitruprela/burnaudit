import { describe, expect, it } from "vitest";
import { MODEL_BY_ID } from "../pricing/catalog";
import type { WorkloadLineInput } from "../pricing/types";
import {
  computeRawMonthlyCost,
  evaluateWorkload,
  evaluateWorkloadLine,
} from "./engine";

describe("cost-engine", () => {
  it("computes exact baseline monthly spend from published per-token prices", () => {
    const line: WorkloadLineInput = {
      id: "line-1",
      label: "Support Bot",
      provider: "openai",
      modelId: "gpt-6.2-astra",
      requestsPerMonth: 40_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "balanced",
      repeatedPrefixShare: 0,
      deferrableBatchShare: 0,
    };

    const result = evaluateWorkloadLine(line);
    // 40k * 3,000 = 120M input tokens @ $8.00/M = $960
    // 40k * 500 = 20M output tokens @ $40.00/M = $800 -> total $1,760
    expect(result.currentMonthlyCost).toBeCloseTo(1760, 6);
  });

  it("never double-counts levers: caching, batch, routing, and Meterline strictly sum to total savings", () => {
    const line: WorkloadLineInput = {
      id: "line-double-count",
      label: "High-volume Support Chat",
      provider: "openai",
      modelId: "gpt-6.2-astra",
      requestsPerMonth: 100_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 600,
      taskType: "chat",
      qualityRequirement: "balanced",
      repeatedPrefixShare: 0.6,
      deferrableBatchShare: 0.3,
    };

    const result = evaluateWorkloadLine(line);

    // 1. Recommended model replaced GPT-6.2 Astra -> caching must be evaluated on recommendedModel, NOT Astra
    expect(result.recommendedModel.id).not.toBe("gpt-6.2-astra");
    const astraNaiveCachingSavings =
      ((100_000 * 4_000 * 0.6) / 1_000_000) * (8.0 - 0.4);
    expect(result.levers.caching).toBeLessThan(astraNaiveCachingSavings);

    // 2. Conservation law: current - sum(all levers) === final optimised cost
    const sumOfLevers =
      result.levers.downgrade +
      result.levers.caching +
      result.levers.batch +
      result.levers.routing +
      result.levers.meterline;

    expect(result.currentMonthlyCost - sumOfLevers).toBeCloseTo(
      result.optimisedWithMeterlineCost,
      6,
    );
    expect(sumOfLevers).toBeCloseTo(
      result.totalSavingsWithMeterlineMonthly,
      6,
    );
    // 3. Monotonically non-increasing cost at each step
    expect(result.afterDowngradeCost).toBeLessThanOrEqual(
      result.currentMonthlyCost,
    );
    expect(result.afterCachingCost).toBeLessThanOrEqual(
      result.afterDowngradeCost,
    );
    expect(result.afterBatchCost).toBeLessThanOrEqual(result.afterCachingCost);
    expect(result.afterRoutingCost).toBeLessThanOrEqual(result.afterBatchCost);
    expect(result.optimisedWithMeterlineCost).toBeLessThanOrEqual(
      result.afterRoutingCost,
    );
  });

  it("respects 'must stay frontier' by blocking downgrades to economy models and disabling routing", () => {
    const line: WorkloadLineInput = {
      id: "line-frontier",
      label: "Complex Agentic Loop",
      provider: "openai",
      modelId: "gpt-6.2-astra",
      requestsPerMonth: 25_000,
      avgInputTokens: 5_000,
      avgOutputTokens: 1_000,
      taskType: "agentic",
      qualityRequirement: "frontier",
      repeatedPrefixShare: 0.5,
      deferrableBatchShare: 0,
    };

    const result = evaluateWorkloadLine(line);
    expect(
      result.recommendedModel.tiersByTask.agentic,
    ).toBe("frontier");
    expect(result.levers.routing).toBe(0);
    expect(result.routerModel).toBeNull();
  });

  it("excludes unsuitable tiny models (e.g. Ministral 3 3B) from code generation even under 'cheapest that works'", () => {
    const line: WorkloadLineInput = {
      id: "line-code",
      label: "PR Review Helper",
      provider: "anthropic",
      modelId: "claude-opus-5-5",
      requestsPerMonth: 50_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 800,
      taskType: "code",
      qualityRequirement: "economy",
      repeatedPrefixShare: 0.4,
      deferrableBatchShare: 0,
    };

    const result = evaluateWorkloadLine(line);
    expect(result.recommendedModel.id).not.toBe("ministral-3-3b");
    expect(result.recommendedModel.id).not.toBe("llama-4-scout");
    expect(result.recommendedModel.tiersByTask.code).not.toBe("unsuitable");
  });

  it("enforces provider minimum prefix token thresholds for prompt caching", () => {
    const shortPrefixLine: WorkloadLineInput = {
      id: "line-short-prefix",
      label: "Short Tagging Prompt",
      provider: "openai",
      modelId: "gpt-6-luna",
      requestsPerMonth: 200_000,
      avgInputTokens: 600,
      avgOutputTokens: 50,
      taskType: "classification",
      qualityRequirement: "economy",
      repeatedPrefixShare: 0.5, // 300 tokens < 1024 minimum
      deferrableBatchShare: 0,
    };

    const result = evaluateWorkloadLine(shortPrefixLine);
    expect(result.levers.caching).toBe(0);
    expect(
      result.leverNotes.some((n) => n.toLowerCase().includes("threshold")),
    ).toBe(true);
  });

  it("handles DeepSeek (no Batch API discount) and non-stacking caching/batch providers without inflating costs", () => {
    const deepseekLine: WorkloadLineInput = {
      id: "line-deepseek",
      label: "Nightly Code Summariser",
      provider: "deepseek",
      modelId: "deepseek-flash",
      requestsPerMonth: 100_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 400,
      taskType: "summarisation",
      qualityRequirement: "economy",
      repeatedPrefixShare: 0.5,
      deferrableBatchShare: 1.0,
    };

    const dsResult = evaluateWorkloadLine(deepseekLine);
    // DeepSeek-V4.1-Flash ($0.15/$0.60) is cheaper than Ministral 3 3B? Wait: Ministral 3 3B is $0.10/$0.10!
    // Let's also test raw cost calculation directly on DeepSeek-V4-Pro kept via code + frontier
    const dsCodeFrontier = evaluateWorkloadLine({
      ...deepseekLine,
      id: "line-ds-code",
      modelId: "deepseek-v4-pro",
      taskType: "code",
      qualityRequirement: "frontier",
    });
    expect(dsCodeFrontier.recommendedModel.id).toBe("deepseek-v4-pro");
    expect(dsCodeFrontier.levers.batch).toBe(0);

    // Non-stacking Gemini 4 Carbon with 80% prefix caching + 100% batch must never cost MORE after batch
    const geminiLine = evaluateWorkloadLine({
      id: "line-gemini-nonstack",
      label: "Long-context RAG",
      provider: "google",
      modelId: "gemini-4-carbon",
      requestsPerMonth: 10_000,
      avgInputTokens: 20_000,
      avgOutputTokens: 500,
      taskType: "rag",
      qualityRequirement: "frontier",
      repeatedPrefixShare: 0.8, // 16k tokens > 4096 floor
      deferrableBatchShare: 1.0,
    });
    expect(geminiLine.afterBatchCost).toBeLessThanOrEqual(
      geminiLine.afterCachingCost,
    );
    expect(dsResult.afterBatchCost).toBeLessThanOrEqual(
      dsResult.afterCachingCost,
    );
  });

  it("classifies multi-line workloads into 'high' (>=$1000) and 'efficient' (<$50) savings bands", () => {
    const highAudit = evaluateWorkload([
      {
        id: "h1",
        label: "Flagship Chat",
        provider: "openai",
        modelId: "gpt-6.2-astra",
        requestsPerMonth: 60_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 600,
        taskType: "chat",
        qualityRequirement: "balanced",
        repeatedPrefixShare: 0.5,
        deferrableBatchShare: 0,
      },
      {
        id: "h2",
        label: "Nightly Ticket Tagging",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 200_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 100,
        taskType: "classification",
        qualityRequirement: "economy",
        repeatedPrefixShare: 0.4,
        deferrableBatchShare: 1.0,
      },
    ]);

    expect(highAudit.savingsBand).toBe("high");
    expect(highAudit.totalSavingsWithMeterlineMonthly).toBeGreaterThanOrEqual(
      1000,
    );
    expect(highAudit.annualSavingsWithMeterline).toBeCloseTo(
      highAudit.totalSavingsWithMeterlineMonthly * 12,
      6,
    );

    const smallEfficient = evaluateWorkload([
      {
        id: "e1",
        label: "Small Hobby Classifier",
        provider: "openai",
        modelId: "gpt-6-luna",
        requestsPerMonth: 50_000,
        avgInputTokens: 500,
        avgOutputTokens: 50,
        taskType: "classification",
        qualityRequirement: "economy",
        repeatedPrefixShare: 0,
        deferrableBatchShare: 0,
      },
    ]);

    expect(smallEfficient.savingsBand).toBe("efficient");
    expect(smallEfficient.totalSavingsWithMeterlineMonthly).toBeLessThan(50);
    // Sanity check raw helper matches
    expect(
      computeRawMonthlyCost(MODEL_BY_ID["gpt-6-luna"], 50_000, 500, 50),
    ).toBeCloseTo(smallEfficient.currentMonthlyCost, 6);
  });
});
