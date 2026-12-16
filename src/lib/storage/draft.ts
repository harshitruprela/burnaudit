import type { InferredFieldName } from "@/lib/intake/schema";
import type { WorkloadLineInput } from "@/lib/pricing/types";

export const WORKLOAD_STORAGE_KEY = "burnaudit_state_v1";
const DRAFT_CHANGE_EVENT = "burnaudit-draft-change";

export interface EditableLine extends WorkloadLineInput {
  inferredFields: InferredFieldName[];
}

export interface WorkloadDraft {
  plainText: string;
  lines: EditableLine[];
}

export function createDefaultLines(): EditableLine[] {
  return [
    {
      id: "line-1",
      label: "Customer Support Bot",
      provider: "openai",
      modelId: "gpt-6.2-astra",
      requestsPerMonth: 40_000,
      avgInputTokens: 3_500,
      avgOutputTokens: 450,
      taskType: "chat",
      qualityRequirement: "balanced",
      repeatedPrefixShare: 0.65,
      deferrableBatchShare: 0,
      inferredFields: [],
    },
    {
      id: "line-2",
      label: "Nightly Ticket Tagging",
      provider: "openai",
      modelId: "gpt-6.2-sol",
      requestsPerMonth: 200_000,
      avgInputTokens: 500,
      avgOutputTokens: 60,
      taskType: "classification",
      qualityRequirement: "economy",
      repeatedPrefixShare: 0.2,
      deferrableBatchShare: 1.0,
      inferredFields: [],
    },
  ];
}

export const SERVER_DRAFT_SNAPSHOT: WorkloadDraft = {
  plainText: "",
  lines: createDefaultLines(),
};

let cachedRaw: string | null = null;
let cachedDraft: WorkloadDraft = SERVER_DRAFT_SNAPSHOT;

export function getWorkloadDraftSnapshot(): WorkloadDraft {
  if (typeof window === "undefined") {
    return SERVER_DRAFT_SNAPSHOT;
  }
  try {
    const raw = window.localStorage.getItem(WORKLOAD_STORAGE_KEY);
    if (!raw) {
      return SERVER_DRAFT_SNAPSHOT;
    }
    if (raw === cachedRaw) {
      return cachedDraft;
    }
    const parsed = JSON.parse(raw) as Partial<WorkloadDraft>;
    const nextDraft: WorkloadDraft = {
      plainText: typeof parsed.plainText === "string" ? parsed.plainText : "",
      lines:
        Array.isArray(parsed.lines) && parsed.lines.length > 0
          ? parsed.lines
          : createDefaultLines(),
    };
    cachedRaw = raw;
    cachedDraft = nextDraft;
    return cachedDraft;
  } catch {
    return SERVER_DRAFT_SNAPSHOT;
  }
}

export function getServerWorkloadDraftSnapshot(): WorkloadDraft {
  return SERVER_DRAFT_SNAPSHOT;
}

export function writeWorkloadDraft(next: WorkloadDraft): void {
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(next);
    cachedRaw = serialized;
    cachedDraft = next;
    window.localStorage.setItem(WORKLOAD_STORAGE_KEY, serialized);
    window.dispatchEvent(new Event(DRAFT_CHANGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearWorkloadDraft(): void {
  if (typeof window === "undefined") return;
  try {
    cachedRaw = null;
    cachedDraft = SERVER_DRAFT_SNAPSHOT;
    window.localStorage.removeItem(WORKLOAD_STORAGE_KEY);
    window.dispatchEvent(new Event(DRAFT_CHANGE_EVENT));
  } catch {
    // Ignore storage errors
  }
}

export function subscribeWorkloadDraft(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }
  const handleStorage = (e: StorageEvent) => {
    if (e.key === WORKLOAD_STORAGE_KEY) {
      onStoreChange();
    }
  };
  window.addEventListener("storage", handleStorage);
  window.addEventListener(DRAFT_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(DRAFT_CHANGE_EVENT, onStoreChange);
  };
}
