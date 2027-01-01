"use client";

import { cn } from "@/lib/cn.js";
import { btnSm, card, focusRing, iconBadge } from "@/lib/ui.js";
import { FiList, FiPlus, FiAlertCircle } from "react-icons/fi";
import QuestionBlockCard from "./QuestionBlockCard.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { computeAssessmentSummary } from "../utils/assessmentSummary.js";
import { QUESTION_TYPE_LIST } from "../utils/questionBlockTypes.js";

export default function QuestionBlockList({
  questionBlocks = [],
  hasPdfLink = false,
  pdfs = [],
  markingChoices,
  errors = {},
  onChange,
  onBlur,
  onAddBlock,
  onDuplicateBlock,
  onMoveBlock,
  onRemoveBlock,
  disabled = false,
}) {
  const { totalQuestions, totalMarks, formattedDuration } = computeAssessmentSummary({}, questionBlocks);
  const canAddMore = questionBlocks.length < ASSESSMENT_LIMITS.MAX_BLOCKS;

  return (
    <div id="questionBlocks" tabIndex={-1} className={cn(card, "@container", "overflow-hidden")}>
      <div className="px-6 py-4 border-b border-border bg-input flex flex-col @lg:flex-row @lg:items-center @lg:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={iconBadge}>
            <FiList className="text-base" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-xl font-semibold text-foreground text-balance">Question Blocks</h2>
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
            {totalMarks} marks · {formattedDuration}
          </StatusBadge>
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-6">
        {errors.questionBlocks && (
          <p
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs font-semibold text-red-700 dark:text-red-400"
          >
            <FiAlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{errors.questionBlocks}</span>
          </p>
        )}

        <div className="space-y-4">
          {questionBlocks.map((block, index) => (
            <QuestionBlockCard
              key={block.id}
              block={block}
              index={index}
              totalBlocks={questionBlocks.length}
              canDuplicate={canAddMore}
              hasPdfLink={hasPdfLink}
              pdfs={pdfs}
              markingChoices={markingChoices}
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
        <div className="rounded-lg border border-dashed border-border bg-input/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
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
                  btnSm.secondary,
                  "disabled:opacity-40",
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
