import { MODEL_BY_ID, MODEL_CATALOG, PROVIDER_LABELS } from "../pricing/catalog";
import type {
  CapabilityTier,
  LineOptimizationResult,
  ModelComparisonOption,
  ModelSpec,
  QualityRequirement,
  SavingsBand,
  TaskType,
  WorkloadAuditSummary,
  WorkloadLineInput,
} from "../pricing/types";

export const METERLINE_COMMITTED_DISCOUNT = 0.2;
export const CACHE_WARM_HIT_RATE = 0.9;

/**
 * Share of requests assumed "easy" enough for a fast economy router model when
 * qualityRequirement is not "must stay frontier" and the current/recommended
 * model is above economy tier.
 */
export const ASSUMED_EASY_ROUTING_SPLIT: Record<TaskType, number> = {
  classification: 0.6,
  rag: 0.45,
  chat: 0.4,
  summarisation: 0.35,
  code: 0.25,
  agentic: 0.2,
};

const TIER_RANK: Record<CapabilityTier, number> = {
  unsuitable: 0,
  economy: 1,
  balanced: 2,
  frontier: 3,
};

const REQUIRED_RANK: Record<QualityRequirement, number> = {
  economy: 1,
  balanced: 2,
  frontier: 3,
};

export function tierMeetsRequirement(
  tier: CapabilityTier,
  requirement: QualityRequirement,
): boolean {
  return TIER_RANK[tier] >= REQUIRED_RANK[requirement];
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

export function computeRawMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): number {
  const inputCost =
    ((requestsPerMonth * avgInputTokens) / 1_000_000) * model.inputPer1M;
  const outputCost =
    ((requestsPerMonth * avgOutputTokens) / 1_000_000) * model.outputPer1M;
  return inputCost + outputCost;
}

function computeAfterCachingCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number,
): { cost: number; applied: boolean; note?: string } {
  const baseline = computeRawMonthlyCost(
    model,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens,
  );
  if (repeatedPrefixShare <= 0) {
    return { cost: baseline, applied: false };
  }
  if (model.cacheReadPer1M === null) {
    return {
      cost: baseline,
      applied: false,
      note: `${model.name} serverless does not guarantee prompt caching`,
    };
  }
  const prefixTokens = avgInputTokens * repeatedPrefixShare;
  if (prefixTokens < model.minCachePrefixTokens) {
    return {
      cost: baseline,
      applied: false,
      note: `Repeated prefix (${Math.round(prefixTokens)} tokens) is below ${model.name}'s ${model.minCachePrefixTokens}-token cache threshold`,
    };
  }

  const writePrice = model.cacheWritePer1M ?? model.inputPer1M;
  const effectiveCachedReadPrice =
    CACHE_WARM_HIT_RATE * model.cacheReadPer1M +
    (1 - CACHE_WARM_HIT_RATE) * writePrice;

  if (effectiveCachedReadPrice >= model.inputPer1M) {
    return { cost: baseline, applied: false };
  }

  const uncachedInputTokens = avgInputTokens * (1 - repeatedPrefixShare);
  const inputCost =
    ((requestsPerMonth *
      (uncachedInputTokens * model.inputPer1M +
        prefixTokens * effectiveCachedReadPrice)) /
      1_000_000);
  const outputCost =
    ((requestsPerMonth * avgOutputTokens) / 1_000_000) * model.outputPer1M;
  const cachedCost = inputCost + outputCost;

  return {
    cost: Math.min(baseline, cachedCost),
    applied: cachedCost < baseline,
  };
}

function computeAfterBatchCost(
  model: ModelSpec,
  afterDowngradeCost: number,
  afterCachingCost: number,
  deferrableBatchShare: number,
): { cost: number; applied: boolean; note?: string } {
  if (deferrableBatchShare <= 0) {
    return { cost: afterCachingCost, applied: false };
  }
  if (model.batchDiscount <= 0) {
    return {
      cost: afterCachingCost,
      applied: false,
      note: `${PROVIDER_LABELS[model.provider]} does not offer a Batch API discount`,
    };
  }

  const syncShare = 1 - deferrableBatchShare;
  const batchEligibleUnitCost = model.batchStacksWithCaching
    ? afterCachingCost * (1 - model.batchDiscount)
    : Math.min(afterCachingCost, afterDowngradeCost * (1 - model.batchDiscount));

  const nextCost =
    afterCachingCost * syncShare + batchEligibleUnitCost * deferrableBatchShare;

  return {
    cost: Math.min(afterCachingCost, nextCost),
    applied: nextCost < afterCachingCost,
  };
}

function formatDollar(amount: number): string {
  if (amount >= 100) return `$${Math.round(amount).toLocaleString("en-US")}`;
  return `$${amount.toFixed(2)}`;
}

function buildTradeOffNote(
  candidate: ModelSpec,
  currentModel: ModelSpec,
  taskType: TaskType,
): string {
  if (candidate.id === currentModel.id) {
    return `Current model (${candidate.tiersByTask[taskType]} tier). ${candidate.benchmarkNote}.`;
  }
  const tier = candidate.tiersByTask[taskType];
  const sameProvider = candidate.provider === currentModel.provider;
  const migrationNote = sameProvider
    ? "Same provider — drop-in model string swap."
    : `Cross-provider swap to ${PROVIDER_LABELS[candidate.provider]}.`;
  return `${tier.toUpperCase()} tier for ${taskType}. ${migrationNote} ${candidate.benchmarkNote}.`;
}

export function evaluateWorkloadLine(
  input: WorkloadLineInput,
): LineOptimizationResult {
  const currentModel = MODEL_BY_ID[input.modelId];
  if (!currentModel) {
    throw new Error(`Unknown modelId: ${input.modelId}`);
  }
  if (!Number.isFinite(input.requestsPerMonth) || input.requestsPerMonth <= 0) {
    throw new Error("requestsPerMonth must be greater than 0");
  }
  if (!Number.isFinite(input.avgInputTokens) || input.avgInputTokens <= 0) {
    throw new Error("avgInputTokens must be greater than 0");
  }
  if (!Number.isFinite(input.avgOutputTokens) || input.avgOutputTokens < 0) {
    throw new Error("avgOutputTokens must be 0 or greater");
  }

  const repeatedPrefixShare = clamp01(input.repeatedPrefixShare);
  const deferrableBatchShare = clamp01(input.deferrableBatchShare);

  // Step 0: Baseline cost
  const currentMonthlyCost = computeRawMonthlyCost(
    currentModel,
    input.requestsPerMonth,
    input.avgInputTokens,
    input.avgOutputTokens,
  );

  // Step 1: Model downgrade (only among models meeting qualityRequirement for taskType)
  const eligibleModels = MODEL_CATALOG.filter((m) =>
    tierMeetsRequirement(m.tiersByTask[input.taskType], input.qualityRequirement),
  ).sort((a, b) => {
    const costA = computeRawMonthlyCost(
      a,
      input.requestsPerMonth,
      input.avgInputTokens,
      input.avgOutputTokens,
    );
    const costB = computeRawMonthlyCost(
      b,
      input.requestsPerMonth,
      input.avgInputTokens,
      input.avgOutputTokens,
    );
    if (Math.abs(costA - costB) < 1e-9) {
      if (a.id === currentModel.id) return -1;
      if (b.id === currentModel.id) return 1;
    }
    return costA - costB;
  });

  const cheapestEligible = eligibleModels[0] ?? currentModel;
  const cheapestEligibleCost = computeRawMonthlyCost(
    cheapestEligible,
    input.requestsPerMonth,
    input.avgInputTokens,
    input.avgOutputTokens,
  );

  const recommendedModel =
    cheapestEligibleCost < currentMonthlyCost ? cheapestEligible : currentModel;

  const afterDowngradeCost = computeRawMonthlyCost(
    recommendedModel,
    input.requestsPerMonth,
    input.avgInputTokens,
    input.avgOutputTokens,
  );
  const downgradeSavings = Math.max(0, currentMonthlyCost - afterDowngradeCost);

  // Step 2: Prompt caching (strictly on recommendedModel)
  const cachingResult = computeAfterCachingCost(
    recommendedModel,
    input.requestsPerMonth,
    input.avgInputTokens,
    input.avgOutputTokens,
    repeatedPrefixShare,
  );
  const afterCachingCost = cachingResult.cost;
  const cachingSavings = Math.max(0, afterDowngradeCost - afterCachingCost);

  // Step 3: Batch pricing (strictly on remaining cost after caching)
  const batchResult = computeAfterBatchCost(
    recommendedModel,
    afterDowngradeCost,
    afterCachingCost,
    deferrableBatchShare,
  );
  const afterBatchCost = batchResult.cost;
  const batchSavings = Math.max(0, afterCachingCost - afterBatchCost);

  // Step 4: Intelligent routing (only if not "must stay frontier" and recommendedModel is above economy)
  let routerModel: ModelSpec | null = null;
  let assumedRoutingEasyShare = 0;
  let afterRoutingCost = afterBatchCost;
  const leverNotes: string[] = [];

  if (cachingResult.note) leverNotes.push(cachingResult.note);
  if (batchResult.note) leverNotes.push(batchResult.note);

  const recommendedTier = recommendedModel.tiersByTask[input.taskType];
  if (input.qualityRequirement === "frontier") {
    leverNotes.push(
      'Routing skipped to honor "must stay frontier" quality requirement.',
    );
  } else if (TIER_RANK[recommendedTier] > TIER_RANK.economy) {
    const economyCandidates = MODEL_CATALOG.filter(
      (m) => m.tiersByTask[input.taskType] !== "unsuitable",
    )
      .map((m) => {
        const raw = computeRawMonthlyCost(
          m,
          input.requestsPerMonth,
          input.avgInputTokens,
          input.avgOutputTokens,
        );
        const c = computeAfterCachingCost(
          m,
          input.requestsPerMonth,
          input.avgInputTokens,
          input.avgOutputTokens,
          repeatedPrefixShare,
        ).cost;
        const b = computeAfterBatchCost(m, raw, c, deferrableBatchShare).cost;
        return { model: m, effectiveCost: b };
      })
      .sort((a, b) => a.effectiveCost - b.effectiveCost);

    const bestRouter = economyCandidates[0];
    if (bestRouter && bestRouter.effectiveCost < afterBatchCost) {
      routerModel = bestRouter.model;
      assumedRoutingEasyShare = ASSUMED_EASY_ROUTING_SPLIT[input.taskType];
      const keepShare = 1 - assumedRoutingEasyShare;
      afterRoutingCost =
        afterBatchCost * keepShare +
        bestRouter.effectiveCost * assumedRoutingEasyShare;
      leverNotes.push(
        `Assumed ${Math.round(assumedRoutingEasyShare * 100)}% easy ${input.taskType} traffic routed to ${routerModel.name}.`,
      );
    }
  }

  const routingSavings = Math.max(0, afterBatchCost - afterRoutingCost);

  // Step 5: Meterline flat 20% committed capacity discount on remaining list cost
  const meterlineSavings = afterRoutingCost * METERLINE_COMMITTED_DISCOUNT;
  const optimisedWithMeterlineCost =
    afterRoutingCost * (1 - METERLINE_COMMITTED_DISCOUNT);

  const totalListSavingsMonthly = Math.max(
    0,
    currentMonthlyCost - afterRoutingCost,
  );
  const totalSavingsWithMeterlineMonthly = Math.max(
    0,
    currentMonthlyCost - optimisedWithMeterlineCost,
  );

  // Build concise 1-sentence reason
  const switched = recommendedModel.id !== currentModel.id;
  let reason: string;
  if (switched) {
    reason = `Switch from ${currentModel.name} to ${recommendedModel.name} (${recommendedModel.tiersByTask[input.taskType]} tier for ${input.taskType}) to save ${formatDollar(downgradeSavings)}/mo before caching and batch.`;
  } else if (cachingSavings + batchSavings + routingSavings > 1) {
    reason = `${currentModel.name} is already the lowest-cost fit for your ${input.taskType} quality bar; apply caching, batch, and routing to cut ${formatDollar(totalListSavingsMonthly)}/mo.`;
  } else {
    reason = `${currentModel.name} is already cost-efficient for this ${input.taskType} workload—only Meterline's 20% committed-capacity discount remains.`;
  }

  const topThreeOptions: ModelComparisonOption[] = eligibleModels
    .slice(0, 3)
    .map((m) => {
      const monthlyListCost = computeRawMonthlyCost(
        m,
        input.requestsPerMonth,
        input.avgInputTokens,
        input.avgOutputTokens,
      );
      return {
        modelId: m.id,
        modelName: m.name,
        provider: m.provider,
        qualityTier: m.tiersByTask[input.taskType],
        monthlyListCost,
        monthlySavingsVsCurrent: currentMonthlyCost - monthlyListCost,
        tradeOff: buildTradeOffNote(m, currentModel, input.taskType),
      };
    });

  return {
    lineId: input.id,
    label: input.label,
    currentModel,
    recommendedModel,
    routerModel,
    assumedRoutingEasyShare,
    currentMonthlyCost,
    afterDowngradeCost,
    afterCachingCost,
    afterBatchCost,
    afterRoutingCost,
    optimisedWithMeterlineCost,
    levers: {
      downgrade: downgradeSavings,
      caching: cachingSavings,
      batch: batchSavings,
      routing: routingSavings,
      meterline: meterlineSavings,
    },
    totalListSavingsMonthly,
    totalSavingsWithMeterlineMonthly,
    annualSavingsWithMeterline: totalSavingsWithMeterlineMonthly * 12,
    reason,
    leverNotes,
    topThreeOptions,
  };
}

export function classifySavingsBand(monthlySavings: number): SavingsBand {
  if (monthlySavings >= 1000) return "high";
  if (monthlySavings < 50) return "efficient";
  return "moderate";
}

export function evaluateWorkload(
  inputs: WorkloadLineInput[],
): WorkloadAuditSummary {
  if (inputs.length === 0) {
    throw new Error("At least one workload line is required");
  }

  const lines = inputs.map(evaluateWorkloadLine);

  const currentMonthlyCost = lines.reduce(
    (sum, l) => sum + l.currentMonthlyCost,
    0,
  );
  const optimisedListMonthlyCost = lines.reduce(
    (sum, l) => sum + l.afterRoutingCost,
    0,
  );
  const optimisedWithMeterlineMonthlyCost = lines.reduce(
    (sum, l) => sum + l.optimisedWithMeterlineCost,
    0,
  );

  const totalLevers = lines.reduce(
    (acc, l) => ({
      downgrade: acc.downgrade + l.levers.downgrade,
      caching: acc.caching + l.levers.caching,
      batch: acc.batch + l.levers.batch,
      routing: acc.routing + l.levers.routing,
      meterline: acc.meterline + l.levers.meterline,
    }),
    { downgrade: 0, caching: 0, batch: 0, routing: 0, meterline: 0 },
  );

  const totalListSavingsMonthly = Math.max(
    0,
    currentMonthlyCost - optimisedListMonthlyCost,
  );
  const totalSavingsWithMeterlineMonthly = Math.max(
    0,
    currentMonthlyCost - optimisedWithMeterlineMonthlyCost,
  );

  return {
    lines,
    currentMonthlyCost,
    optimisedListMonthlyCost,
    optimisedWithMeterlineMonthlyCost,
    totalLevers,
    totalListSavingsMonthly,
    totalSavingsWithMeterlineMonthly,
    annualSavingsWithMeterline: totalSavingsWithMeterlineMonthly * 12,
    savingsBand: classifySavingsBand(totalSavingsWithMeterlineMonthly),
  };
}
