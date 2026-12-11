export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export type ModelScale = "flagship" | "mid" | "small";

export type TaskType =
  | "chat"
  | "classification"
  | "summarisation"
  | "code"
  | "rag"
  | "agentic";

export type QualityRequirement = "frontier" | "balanced" | "economy";

export type CapabilityTier = "frontier" | "balanced" | "economy" | "unsuitable";

export interface ModelSpec {
  id: string;
  name: string;
  provider: ProviderId;
  scale: ModelScale;
  /** USD per 1M input tokens */
  inputPer1M: number;
  /** USD per 1M output tokens */
  outputPer1M: number;
  /** USD per 1M cached input read tokens, or null if unsupported on serverless */
  cacheReadPer1M: number | null;
  /** USD per 1M cached input write tokens, or null if no write surcharge / unsupported */
  cacheWritePer1M: number | null;
  /** Minimum prefix tokens required for prompt caching to activate */
  minCachePrefixTokens: number;
  /** Batch API discount fraction (e.g. 0.5 for 50% off, 0 if unavailable) */
  batchDiscount: number;
  /** Whether batch discount stacks with prompt caching */
  batchStacksWithCaching: boolean;
  /** Context window in tokens */
  contextWindow: number;
  /** Quality tier per task type backed by MODEL_TIERS.md */
  tiersByTask: Record<TaskType, CapabilityTier>;
  /** Short factual benchmark/capability summary */
  benchmarkNote: string;
  /** Official pricing page URL */
  pricingUrl: string;
}

export interface WorkloadLineInput {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Share of input tokens that is a repeated prefix (0..1) */
  repeatedPrefixShare: number;
  /** Share of requests that can tolerate up to 24h batch latency (0..1) */
  deferrableBatchShare: number;
}

export interface ModelComparisonOption {
  modelId: string;
  modelName: string;
  provider: ProviderId;
  qualityTier: CapabilityTier;
  monthlyListCost: number;
  monthlySavingsVsCurrent: number;
  tradeOff: string;
}

export interface LeverBreakdown {
  downgrade: number;
  caching: number;
  batch: number;
  routing: number;
  meterline: number;
}

export interface LineOptimizationResult {
  lineId: string;
  label: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  routerModel: ModelSpec | null;
  assumedRoutingEasyShare: number;
  currentMonthlyCost: number;
  afterDowngradeCost: number;
  afterCachingCost: number;
  afterBatchCost: number;
  afterRoutingCost: number;
  optimisedWithMeterlineCost: number;
  levers: LeverBreakdown;
  totalListSavingsMonthly: number;
  totalSavingsWithMeterlineMonthly: number;
  annualSavingsWithMeterline: number;
  reason: string;
  leverNotes: string[];
  topThreeOptions: ModelComparisonOption[];
}

export type SavingsBand = "high" | "moderate" | "efficient";

export interface WorkloadAuditSummary {
  lines: LineOptimizationResult[];
  currentMonthlyCost: number;
  optimisedListMonthlyCost: number;
  optimisedWithMeterlineMonthlyCost: number;
  totalLevers: LeverBreakdown;
  totalListSavingsMonthly: number;
  totalSavingsWithMeterlineMonthly: number;
  annualSavingsWithMeterline: number;
  savingsBand: SavingsBand;
}
