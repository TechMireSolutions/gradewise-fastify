"use client";

import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import {
  FiCheckCircle,
  FiCircle,
  FiClock,
  FiLayers,
  FiAward,
  FiRepeat,
} from "react-icons/fi";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { computeAssessmentSummary } from "../utils/assessmentSummary.js";
import FormErrorSummary from "./FormErrorSummary.jsx";

const TILE = "rounded-lg border border-border bg-btn-secondary p-4";

export default function AssessmentBlueprintSummary({
  formData,
  questionBlocks,
  passages = [],
  errors = {},
  hasSubmitted = false,
}) {
  const summary = computeAssessmentSummary(formData, questionBlocks);
  const attempts = Number(formData?.maxAttempts) || 1;

  const readinessItems = [
    { key: "title", label: "Title", done: summary.readiness.title },
    { key: "source", label: "Instructions or Link", done: summary.readiness.source },
    { key: "blocks", label: "Question Blocks", done: summary.readiness.blocks },
  ];

  return (
    <section
      aria-label="Live assessment blueprint summary"
      className={cn(card, "@container", "p-5 sm:p-6 space-y-5")}
    >
      {/* Header + Readiness pills */}
      <div className="flex flex-col @lg:flex-row @lg:items-center @lg:justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-foreground text-balance">
            Assessment summary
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
                "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium",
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
        <div className={TILE}>
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1">
            <FiLayers className="h-3.5 w-3.5" aria-hidden="true" />
            Questions
          </div>
          <p className="text-2xl font-medium text-foreground tabular-nums">
            {summary.totalQuestions}
          </p>
          <p className="text-xs text-muted-foreground">
            {summary.blockCount} / {ASSESSMENT_LIMITS.MAX_BLOCKS} blocks
            {passages.length > 0 && ` · ${passages.length} ${passages.length === 1 ? "passage" : "passages"}`}
          </p>
        </div>

        <div className={TILE}>
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1">
            <FiAward className="h-3.5 w-3.5" aria-hidden="true" />
            Total Marks
          </div>
          <p className="text-2xl font-medium text-foreground tabular-nums">
            {summary.totalMarks}
          </p>
          <p className="text-xs text-muted-foreground">
            {summary.hasNegativeMarking ? "Negative marking on" : "No penalty"}
          </p>
        </div>

        <div className={TILE}>
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1">
            <FiClock className="h-3.5 w-3.5" aria-hidden="true" />
            Est. Duration
          </div>
          <p className="text-2xl font-medium text-foreground tabular-nums">
            {summary.formattedDuration}
          </p>
          <p className="text-xs text-muted-foreground">
            Sum of block timers
          </p>
        </div>

        <div className={TILE}>
          <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1">
            <FiRepeat className="h-3.5 w-3.5" aria-hidden="true" />
            Attempts
          </div>
          <p className="text-2xl font-medium text-foreground tabular-nums">{attempts}</p>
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
                className={cn("h-full border-e border-card last:border-e-0", entry.barClass)}
                title={`${entry.label}: ${entry.questions} Qs (${entry.marks} marks)`}
              />
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            {summary.typeBreakdown.map((entry) => (
              <span
                key={entry.type}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-input px-2.5 py-1 text-xs font-medium text-secondary-foreground"
              >
                <span className={cn("h-2 w-2 rounded-full", entry.barClass)} aria-hidden="true" />
                {entry.shortLabel}: {entry.questions} ({entry.percent}%)
              </span>
            ))}
          </div>
        </div>
      )}

      {summary.thinkingBreakdown.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-muted-foreground">Marks per thinking level</h3>
          <dl className="flex flex-wrap gap-2">
            {summary.thinkingBreakdown.map(({ value, label, marks }) => (
              <div
                key={value}
                className="flex gap-1.5 rounded-md border border-border bg-input px-2.5 py-1 text-xs font-medium text-secondary-foreground"
              >
                <dt>{label}:</dt>
                <dd className="tabular-nums">
                  {marks} ({Math.round((marks / summary.totalMarks) * 100)}%)
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}

      {hasSubmitted && <FormErrorSummary errors={errors} />}
    </section>
  );
}
