import { z } from "zod";
import { MODEL_BY_ID } from "../pricing/catalog";
import type { WorkloadLineInput } from "../pricing/types";

export const INTAKE_MAX_CHARS = 2000;

const ProviderEnum = z.enum([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
]);

const TaskTypeEnum = z.enum([
  "chat",
  "classification",
  "summarisation",
  "code",
  "rag",
  "agentic",
]);

const QualityEnum = z.enum(["frontier", "balanced", "economy"]);

const InferredFieldEnum = z.enum([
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
]);

export type InferredFieldName = z.infer<typeof InferredFieldEnum>;

export const RawIntakeLineSchema = z.object({
  label: z.string().trim().min(1).max(80),
  provider: ProviderEnum,
  modelId: z.string().trim().min(1),
  requestsPerMonth: z.number().finite().positive().max(1_000_000_000),
  avgInputTokens: z.number().finite().int().min(10).max(2_000_000),
  avgOutputTokens: z.number().finite().int().min(1).max(384_000),
  taskType: TaskTypeEnum,
  qualityRequirement: QualityEnum,
  repeatedPrefixShare: z.number().finite().min(0).max(1),
  deferrableBatchShare: z.number().finite().min(0).max(1),
  inferredFields: z.array(InferredFieldEnum).default([]),
});

export const IntakeExtractionSchema = z.object({
  lines: z.array(RawIntakeLineSchema).min(1).max(8),
  assumptionsSummary: z.string().trim().max(400).optional(),
});

export interface ExtractedWorkloadLine extends WorkloadLineInput {
  inferredFields: InferredFieldName[];
}

export type IntakeValidationResult =
  | {
      ok: true;
      lines: ExtractedWorkloadLine[];
      assumptionsSummary: string;
    }
  | {
      ok: false;
      error: string;
    };

export function validateIntakePayload(raw: unknown): IntakeValidationResult {
  const parsed = IntakeExtractionSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "LLM response did not match workload schema.",
    };
  }

  const normalizedLines: ExtractedWorkloadLine[] = [];

  for (let i = 0; i < parsed.data.lines.length; i += 1) {
    const item = parsed.data.lines[i];
    const catalogModel = MODEL_BY_ID[item.modelId];
    if (!catalogModel) {
      return {
        ok: false,
        error: `LLM returned unsupported modelId "${item.modelId}".`,
      };
    }

    normalizedLines.push({
      id: `intake-${i + 1}`,
      label: item.label,
      provider: catalogModel.provider,
      modelId: catalogModel.id,
      requestsPerMonth: Math.round(item.requestsPerMonth),
      avgInputTokens: Math.round(item.avgInputTokens),
      avgOutputTokens: Math.round(item.avgOutputTokens),
      taskType: item.taskType,
      qualityRequirement: item.qualityRequirement,
      repeatedPrefixShare: Number(item.repeatedPrefixShare.toFixed(2)),
      deferrableBatchShare: Number(item.deferrableBatchShare.toFixed(2)),
      inferredFields: Array.from(new Set(item.inferredFields)),
    });
  }

  return {
    ok: true,
    lines: normalizedLines,
    assumptionsSummary:
      parsed.data.assumptionsSummary ??
      "Review highlighted inferred values before calculating savings.",
  };
}
