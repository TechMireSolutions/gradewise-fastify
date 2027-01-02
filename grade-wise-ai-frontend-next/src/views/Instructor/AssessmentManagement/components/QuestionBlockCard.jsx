"use client";

import { useEffect } from "react";
import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import { Label, Select } from "@/components/ui/index.js";
import BlockInputField from "./BlockInputField.jsx";
import BlockMarksField from "./BlockMarksField.jsx";
import BlockMoreOptions from "./BlockMoreOptions.jsx";
import DurationPresets from "./DurationPresets.jsx";
import QuestionBlockHeader from "./QuestionBlockHeader.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { getMaxSeconds } from "@/config/questionTypes/index.js";
import { getMarkingChoice } from "../utils/markingSets.js";
import { describeBlock } from "../utils/assessmentSummary.js";
import { formatDuration } from "@/utils/formatDate.js";
import { QUESTION_TYPE_LIST, getDurationPresets, getTypeMeta } from "../utils/questionBlockTypes.js";

/** The first part of the id of every field that can have an error: those always shown, and those under "More options". */
const MAIN_FIELDS = ["questionCount", "duration", "positiveMarks"];
const MORE_FIELDS = ["options", "left-count", "negativeMarks", "criteria", "margin", "wordLimit", "pageFrom", "pageTo", "instructions"];

/** One question block. `view` and `onViewChange` come from `useBlockViews`. */
export default function QuestionBlockCard({
  block,
  view = {},
  onViewChange,
  index,
  isFirst,
  isLast,
  canRemove,
  canDuplicate = true,
  hasPdfLink = false,
  pdfs = [],
  /** The marking sets to choose from, as `useMarkingChoices` gives them. */
  markingChoices,
  errors = {},
  onChange,
  onBlur,
  onDuplicate,
  onMove,
  onRemove,
  disabled = false,
}) {
  const typeMeta = getTypeMeta(block.questionType);
  const countId = `questionCount-${index}`;
  const durationId = `duration-${index}`;
  const choice = getMarkingChoice(block, markingChoices);
  const hasError = (fields) => fields.some((field) => errors[`${field}-${index}`]);
  const hasMoreError = hasError(MORE_FIELDS) || !choice.isAllowed;
  const hasBlockError = hasMoreError || hasError(MAIN_FIELDS);

  // What has an error is shown, so links to the field have somewhere to go.
  const collapsed = Boolean(view.isCollapsed) && !hasBlockError;
  const isMoreOpen = Boolean(view.isMoreOpen) || hasMoreError;
  // And it stays open when the error is gone: nothing closes while someone types in it.
  useEffect(() => {
    if (view.isCollapsed && hasBlockError) onViewChange([block.id], { isCollapsed: false });
    if (!view.isMoreOpen && hasMoreError) onViewChange([block.id], { isMoreOpen: true });
  }, [view, hasBlockError, hasMoreError, block.id, onViewChange]);

  const inputProps = { index, onChange, onBlur, disabled };

  return (
    <div
      id={`question-block-${index}`}
      role="group"
      aria-label={`Question block ${index + 1}`}
      tabIndex={-1}
      className={cn(
        card,
        "@container",
        "p-3.5 sm:p-6 transition duration-200",
        focusRing,
        hasBlockError ? "border-red-500/50" : "border-border/80"
      )}
    >
      <QuestionBlockHeader
        index={index}
        isFirst={isFirst}
        isLast={isLast}
        canRemove={canRemove}
        typeLabel={typeMeta.label}
        summary={describeBlock(block)}
        hasError={hasBlockError}
        canCollapse={!hasBlockError}
        collapsed={collapsed}
        onToggle={() => onViewChange([block.id], { isCollapsed: !collapsed })}
        canDuplicate={canDuplicate}
        onDuplicate={onDuplicate}
        onMove={onMove}
        onRemove={onRemove}
        disabled={disabled}
      />

      {!collapsed && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4 @lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
            <div className="col-span-2 @lg:col-span-1">
              <Label htmlFor={`questionType-${index}`}>Question Type</Label>
              <Select
                id={`questionType-${index}`}
                name={`questionType-${index}`}
                value={block.questionType}
                onChange={(e) => onChange(index, "questionType", e.target.value)}
                disabled={disabled}
              >
                {QUESTION_TYPE_LIST.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
              <p className="mt-1 text-xs text-muted-foreground">{typeMeta.description}</p>
            </div>

            <BlockInputField
              {...inputProps}
              id={countId}
              label="Questions"
              field="questionCount"
              value={block.questionCount}
              error={errors[countId]}
              inputMode="numeric"
              min={ASSESSMENT_LIMITS.MIN_QUESTIONS}
              max={ASSESSMENT_LIMITS.MAX_QUESTIONS}
              step="1"
              required
            />
            <BlockMarksField {...inputProps} block={block} label="Marks each" isFixed={choice.mustUseSet} errors={errors} />
          </div>

          <div className="grid gap-x-4 @lg:grid-cols-2">
            <BlockInputField
              {...inputProps}
              id={durationId}
              name={`durationPerQuestion-${index}`}
              label="Time per Question (seconds)"
              field="durationPerQuestion"
              value={block.durationPerQuestion}
              error={errors[durationId]}
              inputMode="numeric"
              min={ASSESSMENT_LIMITS.MIN_DURATION}
              max={getMaxSeconds(block.questionType)}
              step="5"
              required
            >
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">{formatDuration(block.durationPerQuestion)} for each question</p>
            </BlockInputField>
            {/* Level with the input, below where its label is. */}
            <div className="@lg:pt-5">
              <DurationPresets
                presets={getDurationPresets(block.questionType)}
                value={block.durationPerQuestion}
                onChange={(seconds) => onChange(index, "durationPerQuestion", String(seconds))}
                disabled={disabled}
              />
            </div>
          </div>

          <BlockMoreOptions
            {...inputProps}
            block={block}
            errors={errors}
            isOpen={isMoreOpen}
            canClose={!hasMoreError}
            onToggle={() => onViewChange([block.id], { isMoreOpen: !isMoreOpen })}
            markingChoice={choice}
            markingChoices={markingChoices}
            hasPdfLink={hasPdfLink}
            pdfs={pdfs}
          />
        </div>
      )}
    </div>
  );
}
