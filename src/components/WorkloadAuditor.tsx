"use client";

import { useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  Copy,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import { evaluateWorkload } from "@/lib/cost-engine/engine";
import { INTAKE_MAX_CHARS, type InferredFieldName } from "@/lib/intake/schema";
import {
  getModelsByProvider,
  PROVIDER_LABELS,
  TASK_TYPE_LABELS,
} from "@/lib/pricing/catalog";
import type {
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadAuditSummary,
} from "@/lib/pricing/types";
import {
  clearWorkloadDraft,
  type EditableLine,
  getServerWorkloadDraftSnapshot,
  getWorkloadDraftSnapshot,
  subscribeWorkloadDraft,
  writeWorkloadDraft,
} from "@/lib/storage/draft";
import { AuditResultsView } from "./AuditResultsView";

const EXAMPLE_PROMPT =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

function InferredBadge({
  line,
  field,
}: {
  line: EditableLine;
  field: InferredFieldName;
}) {
  if (!line.inferredFields.includes(field)) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-900">
      AI-estimated
    </span>
  );
}

export function WorkloadAuditor() {
  const draft = useSyncExternalStore(
    subscribeWorkloadDraft,
    getWorkloadDraftSnapshot,
    getServerWorkloadDraftSnapshot,
  );
  const { plainText, lines } = draft;

  const [intakeLoading, setIntakeLoading] = useState(false);
  const [intakeStatus, setIntakeStatus] = useState<{
    kind: "success" | "fallback";
    message: string;
  } | null>(null);

  const [audit, setAudit] = useState<WorkloadAuditSummary | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Post-results lead capture state
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState("");
  const [savingReport, setSavingReport] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedReport, setSavedReport] = useState<{
    reportUrl: string;
    emailSent: boolean;
    emailNote?: string;
    persistedToDb: boolean;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  function setPlainText(nextText: string) {
    writeWorkloadDraft({ plainText: nextText, lines });
  }

  function updateLine<K extends keyof EditableLine>(
    index: number,
    key: K,
    value: EditableLine[K],
  ) {
    setAudit(null);
    setSavedReport(null);
    const nextLines = lines.map((item, idx) => {
      if (idx !== index) return item;
      const nextInferred = item.inferredFields.filter((f) => f !== key);
      if (key === "provider") {
        const nextProvider = value as ProviderId;
        const models = getModelsByProvider(nextProvider);
        return {
          ...item,
          provider: nextProvider,
          modelId: models[0]?.id ?? item.modelId,
          inferredFields: nextInferred.filter((f) => f !== "modelId"),
        };
      }
      return {
        ...item,
        [key]: value,
        inferredFields: nextInferred,
      };
    });
    writeWorkloadDraft({ plainText, lines: nextLines });
  }

  function addLine() {
    setAudit(null);
    setSavedReport(null);
    const nextIndex = lines.length + 1;
    const nextLines: EditableLine[] = [
      ...lines,
      {
        id: `line-${Date.now()}`,
        label: `Workload ${nextIndex}`,
        provider: "anthropic",
        modelId: "claude-sonnet-5-5",
        requestsPerMonth: 25_000,
        avgInputTokens: 2_000,
        avgOutputTokens: 400,
        taskType: "rag",
        qualityRequirement: "balanced",
        repeatedPrefixShare: 0.4,
        deferrableBatchShare: 0,
        inferredFields: [],
      },
    ];
    writeWorkloadDraft({ plainText, lines: nextLines });
  }

  function removeLine(index: number) {
    if (lines.length <= 1) return;
    setAudit(null);
    setSavedReport(null);
    writeWorkloadDraft({
      plainText,
      lines: lines.filter((_, idx) => idx !== index),
    });
  }

  function resetWorkload() {
    clearWorkloadDraft();
    setIntakeStatus(null);
    setAudit(null);
    setSavedReport(null);
    setFormError(null);
  }

  async function handlePlainEnglishParse(e: React.FormEvent) {
    e.preventDefault();
    if (!plainText.trim()) {
      setIntakeStatus({
        kind: "fallback",
        message:
          "Describe your workload above, or edit the manual workload lines directly below.",
      });
      return;
    }

    setIntakeLoading(true);
    setIntakeStatus(null);
    setAudit(null);
    setSavedReport(null);

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: plainText }),
      });

      const data = (await res.json()) as {
        ok: boolean;
        lines?: EditableLine[];
        assumptionsSummary?: string;
        message?: string;
      };

      if (!res.ok || !data.ok || !data.lines?.length) {
        setIntakeStatus({
          kind: "fallback",
          message:
            data.message ??
            "Could not parse with AI right now. Switched to the manual workload builder below.",
        });
        return;
      }

      writeWorkloadDraft({ plainText, lines: data.lines });
      setIntakeStatus({
        kind: "success",
        message:
          data.assumptionsSummary ??
          "Extracted workload lines below. Review and adjust any AI-estimated fields before calculating.",
      });
    } catch {
      setIntakeStatus({
        kind: "fallback",
        message:
          "Network error reaching AI intake. Please edit your workload lines manually below.",
      });
    } finally {
      setIntakeLoading(false);
    }
  }

  function handleCalculate() {
    setFormError(null);
    setSavedReport(null);
    try {
      const computed = evaluateWorkload(lines);
      setAudit(computed);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : "Please check that every workload line has positive volume and token counts.",
      );
    }
  }

  async function handleSaveReport(includeLead: boolean) {
    if (!audit) return;
    setSaveError(null);

    if (includeLead && !email.trim()) {
      setSaveError("Please enter your email address to send the report link.");
      return;
    }

    setSavingReport(true);
    try {
      const intent =
        audit.savingsBand === "high"
          ? "meterline_call"
          : audit.savingsBand === "efficient"
            ? "price_drop_alert"
            : "save_report";

      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workloadLines: lines.map((line) => ({
            id: line.id,
            label: line.label,
            provider: line.provider,
            modelId: line.modelId,
            requestsPerMonth: line.requestsPerMonth,
            avgInputTokens: line.avgInputTokens,
            avgOutputTokens: line.avgOutputTokens,
            taskType: line.taskType,
            qualityRequirement: line.qualityRequirement,
            repeatedPrefixShare: line.repeatedPrefixShare,
            deferrableBatchShare: line.deferrableBatchShare,
          })),
          lead: includeLead
            ? {
                email: email.trim(),
                companyName: companyName.trim() || undefined,
                role: role.trim() || undefined,
                monthlySpendBand: spendBand || undefined,
                intent,
              }
            : undefined,
        }),
      });

      const data = (await res.json()) as {
        error?: string;
        reportUrl?: string;
        emailSent?: boolean;
        emailNote?: string;
        persistedToDb?: boolean;
      };

      if (!res.ok || !data.reportUrl) {
        setSaveError(data.error ?? "Failed to save report.");
        return;
      }

      setSavedReport({
        reportUrl: data.reportUrl,
        emailSent: Boolean(data.emailSent),
        emailNote: data.emailNote,
        persistedToDb: Boolean(data.persistedToDb),
      });
    } catch {
      setSaveError("Network error while saving report. Please try again.");
    } finally {
      setSavingReport(false);
    }
  }

  async function copyShareUrl() {
    if (!savedReport?.reportUrl) return;
    try {
      await navigator.clipboard.writeText(savedReport.reportUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div id="auditor" className="space-y-8">
      {/* Step 1: Plain-English Intake */}
      <section
        aria-labelledby="intake-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-emerald-700 uppercase">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Step 1 &middot; Optional AI Intake
            </span>
            <h2
              id="intake-heading"
              className="mt-1 text-lg font-semibold text-slate-950"
            >
              Describe your LLM workload in plain English
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setPlainText(EXAMPLE_PROMPT)}
            className="self-start rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            Load example prompt
          </button>
        </div>

        <form onSubmit={handlePlainEnglishParse} className="mt-4 space-y-3">
          <div>
            <label htmlFor="plain-english-input" className="sr-only">
              Describe your models, monthly request volume, prompt lengths, and
              tasks
            </label>
            <textarea
              id="plain-english-input"
              rows={3}
              maxLength={INTAKE_MAX_CHARS}
              value={plainText}
              onChange={(e) => setPlainText(e.target.value)}
              placeholder={EXAMPLE_PROMPT}
              className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:ring-2 focus:ring-slate-900/15 focus:outline-none"
            />
            <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
              <span>
                Used only to pre-fill fields for your review. Cost math is 100%
                deterministic.
              </span>
              <span className="font-mono tabular-nums">
                {plainText.length} / {INTAKE_MAX_CHARS}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={intakeLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {intakeLoading ? "Parsing workload..." : "Parse with AI for review"}
            </button>
            <a
              href="#manual-builder"
              className="text-xs font-medium text-slate-600 underline underline-offset-4 hover:text-slate-900"
            >
              Skip AI &amp; edit manually
            </a>
          </div>
        </form>

        {intakeStatus && (
          <div
            role="status"
            aria-live="polite"
            className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-sm ${
              intakeStatus.kind === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-amber-200 bg-amber-50 text-amber-950"
            }`}
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <p>{intakeStatus.message}</p>
          </div>
        )}
      </section>

      {/* Step 2: Review & Edit Manual Workload Builder */}
      <section
        id="manual-builder"
        aria-labelledby="builder-heading"
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
              Step 2 &middot; Review &amp; Edit Workload
            </span>
            <h2
              id="builder-heading"
              className="mt-1 text-lg font-semibold text-slate-950"
            >
              Your workload lines (persisted locally)
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={resetWorkload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
            <button
              type="button"
              onClick={addLine}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-900 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900 transition hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add workload line
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          {lines.map((line, index) => {
            const providerModels = getModelsByProvider(line.provider);
            const prefixId = `line-${line.id}`;
            return (
              <fieldset
                key={line.id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
              >
                <legend className="sr-only">
                  Workload line {index + 1}: {line.label}
                </legend>

                <div className="mb-4 flex items-center justify-between gap-3">
                  <div className="flex-1">
                    <label
                      htmlFor={`${prefixId}-label`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Workload name
                      <InferredBadge line={line} field="label" />
                    </label>
                    <input
                      id={`${prefixId}-label`}
                      type="text"
                      value={line.label}
                      onChange={(e) =>
                        updateLine(index, "label", e.target.value)
                      }
                      className="mt-1 w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {lines.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeLine(index)}
                      aria-label={`Remove ${line.label}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-red-300 hover:text-red-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Remove
                    </button>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Provider */}
                  <div>
                    <label
                      htmlFor={`${prefixId}-provider`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Current provider
                      <InferredBadge line={line} field="provider" />
                    </label>
                    <select
                      id={`${prefixId}-provider`}
                      value={line.provider}
                      onChange={(e) =>
                        updateLine(
                          index,
                          "provider",
                          e.target.value as ProviderId,
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {(Object.keys(PROVIDER_LABELS) as ProviderId[]).map(
                        (pid) => (
                          <option key={pid} value={pid}>
                            {PROVIDER_LABELS[pid]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  {/* Model */}
                  <div>
                    <label
                      htmlFor={`${prefixId}-model`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Current model
                      <InferredBadge line={line} field="modelId" />
                    </label>
                    <select
                      id={`${prefixId}-model`}
                      value={line.modelId}
                      onChange={(e) =>
                        updateLine(index, "modelId", e.target.value)
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {providerModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Task type */}
                  <div>
                    <label
                      htmlFor={`${prefixId}-task`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Task type
                      <InferredBadge line={line} field="taskType" />
                    </label>
                    <select
                      id={`${prefixId}-task`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateLine(
                          index,
                          "taskType",
                          e.target.value as TaskType,
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      {(Object.keys(TASK_TYPE_LABELS) as TaskType[]).map(
                        (tid) => (
                          <option key={tid} value={tid}>
                            {TASK_TYPE_LABELS[tid]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  {/* Quality requirement */}
                  <div>
                    <label
                      htmlFor={`${prefixId}-quality`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Quality requirement
                      <InferredBadge line={line} field="qualityRequirement" />
                    </label>
                    <select
                      id={`${prefixId}-quality`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLine(
                          index,
                          "qualityRequirement",
                          e.target.value as QualityRequirement,
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="frontier">Must stay frontier</option>
                      <option value="balanced">Good enough is fine</option>
                      <option value="economy">Cheapest that works</option>
                    </select>
                  </div>

                  {/* Requests per month */}
                  <div>
                    <label
                      htmlFor={`${prefixId}-reqs`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Requests / month
                      <InferredBadge line={line} field="requestsPerMonth" />
                    </label>
                    <input
                      id={`${prefixId}-reqs`}
                      type="number"
                      min={1}
                      step={1000}
                      value={line.requestsPerMonth}
                      onChange={(e) =>
                        updateLine(
                          index,
                          "requestsPerMonth",
                          Math.max(0, Number(e.target.value)),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {/* Avg input tokens */}
                  <div>
                    <label
                      htmlFor={`${prefixId}-in`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Avg input tokens / req
                      <InferredBadge line={line} field="avgInputTokens" />
                    </label>
                    <input
                      id={`${prefixId}-in`}
                      type="number"
                      min={1}
                      step={100}
                      value={line.avgInputTokens}
                      onChange={(e) =>
                        updateLine(
                          index,
                          "avgInputTokens",
                          Math.max(0, Number(e.target.value)),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {/* Avg output tokens */}
                  <div>
                    <label
                      htmlFor={`${prefixId}-out`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Avg output tokens / req
                      <InferredBadge line={line} field="avgOutputTokens" />
                    </label>
                    <input
                      id={`${prefixId}-out`}
                      type="number"
                      min={0}
                      step={50}
                      value={line.avgOutputTokens}
                      onChange={(e) =>
                        updateLine(
                          index,
                          "avgOutputTokens",
                          Math.max(0, Number(e.target.value)),
                        )
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {/* Prefix caching + batch sliders */}
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                        <label htmlFor={`${prefixId}-prefix`}>
                          Repeated prefix
                          <InferredBadge
                            line={line}
                            field="repeatedPrefixShare"
                          />
                        </label>
                        <span className="font-mono">
                          {Math.round(line.repeatedPrefixShare * 100)}%
                        </span>
                      </div>
                      <input
                        id={`${prefixId}-prefix`}
                        type="range"
                        min={0}
                        max={95}
                        step={5}
                        value={Math.round(line.repeatedPrefixShare * 100)}
                        onChange={(e) =>
                          updateLine(
                            index,
                            "repeatedPrefixShare",
                            Number(e.target.value) / 100,
                          )
                        }
                        className="mt-1 w-full accent-slate-900"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                        <label htmlFor={`${prefixId}-batch`}>
                          Can wait up to 24h
                          <InferredBadge
                            line={line}
                            field="deferrableBatchShare"
                          />
                        </label>
                        <span className="font-mono">
                          {Math.round(line.deferrableBatchShare * 100)}%
                        </span>
                      </div>
                      <input
                        id={`${prefixId}-batch`}
                        type="range"
                        min={0}
                        max={100}
                        step={10}
                        value={Math.round(line.deferrableBatchShare * 100)}
                        onChange={(e) =>
                          updateLine(
                            index,
                            "deferrableBatchShare",
                            Number(e.target.value) / 100,
                          )
                        }
                        className="mt-1 w-full accent-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>

        {formError && (
          <p role="alert" className="mt-4 text-sm font-medium text-red-700">
            {formError}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
          <p className="text-xs text-slate-500">
            No login required. Your workload stays in your browser until you
            choose to save or share a report.
          </p>
          <button
            type="button"
            onClick={handleCalculate}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            Calculate exact savings
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Step 3: Results & Post-Results Save / Share */}
      {audit && (
        <div className="space-y-8 pt-2">
          <AuditResultsView audit={audit} linesInput={lines} />

          <section
            id="save-report"
            aria-labelledby="save-report-heading"
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7"
          >
            <h3
              id="save-report-heading"
              className="text-lg font-semibold text-slate-950"
            >
              {audit.savingsBand === "efficient"
                ? "Tell me when prices drop for my stack"
                : audit.savingsBand === "high"
                  ? "Save your report & book a Meterline architecture review"
                  : "Save & share this report"}
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              We&apos;ll email you a permanent link to this breakdown. Public
              share URLs strip your email and company name automatically.
            </p>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="lead-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Work email
                </label>
                <input
                  id="lead-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@company.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-company"
                  className="block text-xs font-medium text-slate-700"
                >
                  Company name (optional)
                </label>
                <input
                  id="lead-company"
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Acme AI"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-role"
                  className="block text-xs font-medium text-slate-700"
                >
                  Role (optional)
                </label>
                <input
                  id="lead-role"
                  type="text"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="CTO / Staff Engineer"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="lead-spend"
                  className="block text-xs font-medium text-slate-700"
                >
                  Monthly LLM spend band (optional)
                </label>
                <select
                  id="lead-spend"
                  value={spendBand}
                  onChange={(e) => setSpendBand(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">Select band</option>
                  <option value="under_500">Under $500/mo</option>
                  <option value="500_2k">$500 – $2,000/mo</option>
                  <option value="2k_10k">$2,000 – $10,000/mo</option>
                  <option value="10k_50k">$10,000 – $50,000/mo</option>
                  <option value="over_50k">$50,000+/mo</option>
                </select>
              </div>
            </div>

            {saveError && (
              <p role="alert" className="mt-3 text-sm font-medium text-red-700">
                {saveError}
              </p>
            )}

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={savingReport}
                onClick={() => handleSaveReport(true)}
                className="rounded-lg bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {savingReport
                  ? "Saving..."
                  : audit.savingsBand === "high"
                    ? "Email Report & Request Meterline Call"
                    : audit.savingsBand === "efficient"
                      ? "Notify Me on Price Drops"
                      : "Save & Email My Report"}
              </button>

              <button
                type="button"
                disabled={savingReport}
                onClick={() => handleSaveReport(false)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
              >
                Create public link without email
              </button>
            </div>

            {savedReport && (
              <div
                role="status"
                aria-live="polite"
                className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4"
              >
                <p className="text-sm font-semibold text-emerald-950">
                  Public shareable report created
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <a
                    href={savedReport.reportUrl}
                    className="font-mono text-xs text-emerald-800 underline underline-offset-4 break-all"
                  >
                    {savedReport.reportUrl}
                  </a>
                  <button
                    type="button"
                    onClick={copyShareUrl}
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copy link
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-2 text-xs text-emerald-800">
                  {savedReport.emailSent
                    ? "Report link emailed via Resend."
                    : savedReport.emailNote
                      ? `Report saved (${savedReport.emailNote}).`
                      : "Share this link on Slack, X, or with your team."}
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
