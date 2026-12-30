"use client";

import { cn } from "@/lib/cn.js";
import { card, focusRing, statSurface } from "@/lib/ui.js";
import {
  FiCheckCircle,
  FiCircle,
  FiAlertCircle,
  FiClock,
  FiLayers,
  FiAward,
  FiRepeat,
} from "react-icons/fi";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { computeAssessmentSummary } from "../utils/assessmentBuilderUtils.js";

const FIELD_LABELS = {
  title: "Assessment Title",
  maxAttempts: "Number of Attempts",
  prompt: "AI Directives & Prompt",
  questionBlocks: "Question Blocks",
};

function formatErrorLabel(fieldId) {
  if (FIELD_LABELS[fieldId]) return FIELD_LABELS[fieldId];
  const linkMatch = /^external-link-(\d+)$/.exec(fieldId);
  if (linkMatch) return `Resource Link ${Number(linkMatch[1]) + 1}`;
  const blockMatch = /^(questionCount|duration|options|left-count|positiveMarks|negativeMarks)-(\d+)$/.exec(fieldId);
  if (blockMatch) {
    const names = {
      questionCount: "Questions",
      duration: "Duration",
      options: "Choices",
      "left-count": "Matching Pairs",
      positiveMarks: "Positive Marks",
      negativeMarks: "Negative Marks",
    };
    return `Block ${Number(blockMatch[2]) + 1} · ${names[blockMatch[1]] || blockMatch[1]}`;
  }
  return fieldId;
}

export default function AssessmentBlueprintSummary({
  formData,
  questionBlocks,
  errors = {},
  hasSubmitted = false,
  onJumpToField,
}) {
  const summary = computeAssessmentSummary(formData, questionBlocks);
  const attempts = Number(formData?.maxAttempts) || 1;
  const errorEntries = Object.entries(errors);

  const readinessItems = [
    { key: "title", label: "Title", done: summary.readiness.title },
    { key: "source", label: "Prompt or Link", done: summary.readiness.source },
    { key: "blocks", label: "Question Blocks", done: summary.readiness.blocks },
  ];

  const handleJump = (fieldId) => {
    if (onJumpToField) {
      onJumpToField(fieldId);
      return;
    }
    if (typeof document === "undefined") return;
    const el = document.getElementById(fieldId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus({ preventScroll: true });
    }
  };

  return (
    <section
      aria-label="Live assessment blueprint summary"
      className={cn(card, "@container", "shadow-xl p-5 sm:p-6 space-y-5")}
    >
      {/* Header + Readiness pills */}
      <div className="flex flex-col @lg:flex-row @lg:items-center @lg:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-foreground text-balance">
            Live Assessment Blueprint
          </h2>
          <p className="text-xs text-muted-foreground text-pretty">
            Updates automatically as you adjust attempts, sources, and question blocks
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {readinessItems.map((item) => (
            <span
              key={item.key}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
                item.done
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-border bg-input text-muted-foreground"
              )}
            >
              {item.done ? (
                <FiCheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <FiCircle className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {item.label}
            </span>
          ))}
        </div>
      </div>

      {/* Stat Tiles */}
      <div className="grid grid-cols-2 @md:grid-cols-4 gap-3">
        <div className={cn(statSurface.indigo, "p-3.5 rounded-xl")}>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 mb-1">
            <FiLayers className="h-3.5 w-3.5" aria-hidden="true" />
            Questions
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">
            {summary.totalQuestions}
          </p>
          <p className="text-xs text-muted-foreground">
            {summary.blockCount} / {ASSESSMENT_LIMITS.MAX_BLOCKS} blocks
          </p>
        </div>

        <div className={cn(statSurface.emerald, "p-3.5 rounded-xl")}>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
            <FiAward className="h-3.5 w-3.5" aria-hidden="true" />
            Total Marks
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">
            {summary.totalMarks}
          </p>
          <p className="text-xs text-muted-foreground">
            {summary.hasNegativeMarking ? "Negative marking on" : "No penalty"}
          </p>
        </div>

        <div className={cn(statSurface.amber, "p-3.5 rounded-xl")}>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
            <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
            Est. Duration
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">
            {summary.formattedDuration}
          </p>
          <p className="text-xs text-muted-foreground">
            Sum of block timers
          </p>
        </div>

        <div className="p-3.5 rounded-xl border border-border bg-input">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-secondary-foreground mb-1">
            <FiRepeat className="h-3.5 w-3.5" aria-hidden="true" />
            Attempts
          </div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{attempts}</p>
          <p className="text-xs text-muted-foreground">
            Allowed per student
          </p>
        </div>
      </div>

      {/* Proportional Question Mix Bar */}
      {summary.typeBreakdown.length > 0 && (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
            <span>Question Mix</span>
            <span>{summary.totalQuestions} total</span>
          </div>
          <div
            className="h-2.5 w-full overflow-hidden rounded-full bg-input border border-border flex"
            role="img"
            aria-label={summary.typeBreakdown
              .map((entry) => `${entry.label}: ${entry.questions} (${entry.percent}%)`)
              .join(", ")}
          >
            {summary.typeBreakdown.map((entry) => (
              <div
                key={entry.type}
                style={{ width: `${Math.max(entry.percent, 4)}%` }}
                className={cn("h-full transition-all duration-300", entry.barClass)}
                title={`${entry.label}: ${entry.questions} Qs (${entry.marks} marks)`}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {summary.typeBreakdown.map((entry) => (
              <span
                key={entry.type}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-input px-2.5 py-1 text-xs font-medium text-secondary-foreground"
              >
                <span className={cn("h-2 w-2 rounded-full", entry.barClass)} aria-hidden="true" />
                {entry.shortLabel}: {entry.questions} ({entry.percent}%)
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Accessible Validation Error Summary (shown only after submit attempt) */}
      {hasSubmitted && errorEntries.length > 0 && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 space-y-2"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-red-700 dark:text-red-400">
            <FiAlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Please fix {errorEntries.length}{" "}
              {errorEntries.length === 1 ? "issue" : "issues"} before continuing
            </span>
          </div>
          <ul className="space-y-1">
            {errorEntries.map(([fieldId, message]) => (
              <li key={fieldId}>
                <button
                  type="button"
                  onClick={() => handleJump(fieldId)}
                  className={cn(
                    "min-h-11 sm:min-h-0 text-start text-xs font-medium text-red-700 dark:text-red-300 underline decoration-red-500/40 underline-offset-2 hover:decoration-red-500 cursor-pointer rounded px-1 py-0.5",
                    focusRing
                  )}
                >
                  <span className="font-semibold">{formatErrorLabel(fieldId)}:</span> {message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
