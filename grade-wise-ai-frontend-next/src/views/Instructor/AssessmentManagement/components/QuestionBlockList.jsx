"use client";

import { cn } from "@/lib/cn.js";
import { btn, card, focusRing, iconBadge } from "@/lib/ui.js";
import { FiList, FiPlus, FiAlertCircle } from "react-icons/fi";
import QuestionBlockCard from "./QuestionBlockCard.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { QUESTION_TYPE_LIST, formatDuration } from "../utils/assessmentBuilderUtils.js";

export default function QuestionBlockList({
  questionBlocks = [],
  errors = {},
  onChange,
  onBlur,
  onAddBlock,
  onDuplicateBlock,
  onMoveBlock,
  onRemoveBlock,
  disabled = false,
}) {
  const totalQuestions = questionBlocks.reduce(
    (sum, b) => sum + (Number(b.questionCount) || 0),
    0
  );

  const totalMarks =
    Math.round(
      questionBlocks.reduce(
        (sum, b) =>
          sum + (Number(b.questionCount) || 0) * Math.abs(Number(b.positiveMarks) || 0),
        0
      ) * 100
    ) / 100;

  const totalTimeSeconds = questionBlocks.reduce(
    (sum, b) => sum + (Number(b.questionCount) || 0) * (Number(b.durationPerQuestion) || 0),
    0
  );

  const canAddMore = questionBlocks.length < ASSESSMENT_LIMITS.MAX_BLOCKS;

  return (
    <div id="questionBlocks" tabIndex={-1} className={cn(card, "@container", "shadow-2xl overflow-hidden")}>
      <div className="px-6 py-4 border-b border-border bg-input flex flex-col @lg:flex-row @lg:items-center @lg:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={cn("p-2.5 rounded-xl", iconBadge)}>
            <FiList className="text-white text-base" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground text-balance">Question Blocks</h2>
            <p className="text-xs text-muted-foreground text-pretty">
              Mix, reorder, duplicate, and customize question types for AI generation
            </p>
          </div>
        </div>

        {/* Live Summary Chips */}
        <div className="flex flex-wrap items-center gap-2 self-start @lg:self-auto text-xs font-semibold">
          <StatusBadge variant="neutral">
            {questionBlocks.length} / {ASSESSMENT_LIMITS.MAX_BLOCKS} Blocks
          </StatusBadge>
          <StatusBadge variant="info">
            {totalQuestions} {totalQuestions === 1 ? "Question" : "Questions"}
          </StatusBadge>
          <StatusBadge variant="success">
            {totalMarks} marks · {formatDuration(totalTimeSeconds)}
          </StatusBadge>
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-6">
        {errors.questionBlocks && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-700 dark:text-red-400"
          >
            <FiAlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errors.questionBlocks}</span>
          </p>
        )}

        <div className="space-y-4">
          {questionBlocks.map((block, index) => (
            <QuestionBlockCard
              key={block.id || `block-fallback-${index}`}
              block={block}
              index={index}
              totalBlocks={questionBlocks.length}
              canDuplicate={canAddMore}
              errors={errors}
              onChange={onChange}
              onBlur={onBlur}
              onDuplicate={onDuplicateBlock}
              onMove={onMoveBlock}
              onRemove={onRemoveBlock}
              disabled={disabled}
            />
          ))}
        </div>

        {/* Dynamic Quick-Add Block Bar */}
        <div className="rounded-xl border border-dashed border-border bg-input/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Add a Question Block
            </span>
            {!canAddMore && (
              <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                Maximum {ASSESSMENT_LIMITS.MAX_BLOCKS} blocks reached
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {QUESTION_TYPE_LIST.map((typeMeta) => (
              <button
                key={typeMeta.value}
                type="button"
                onClick={() => onAddBlock(typeMeta.value)}
                disabled={disabled || !canAddMore}
                className={cn(
                  btn.secondary,
                  "min-h-11 px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed",
                  focusRing
                )}
              >
                <span className={cn("h-2 w-2 rounded-full shrink-0", typeMeta.barClass)} aria-hidden="true" />
                <FiPlus className="text-sm" aria-hidden="true" />
                {typeMeta.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
