"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import { Label, Select } from "@/components/ui/index.js";
import BlockTypeFields from "./BlockTypeFields.jsx";
import BlockInputField from "./BlockInputField.jsx";
import QuestionBlockHeader from "./QuestionBlockHeader.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import {
  DURATION_PRESETS,
  QUESTION_TYPE_LIST,
  QUESTION_TYPE_META,
  formatDuration,
} from "../utils/assessmentBuilderUtils.js";

export default function QuestionBlockCard({
  block,
  index,
  totalBlocks,
  canDuplicate = true,
  errors = {},
  onChange,
  onBlur,
  onDuplicate,
  onMove,
  onRemove,
  disabled = false,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const typeMeta = QUESTION_TYPE_META[block.questionType] || QUESTION_TYPE_META.multiple_choice;

  const count = Math.max(0, Number(block.questionCount) || 0);
  const duration = Math.max(0, Number(block.durationPerQuestion) || 0);
  const posMarks = Math.abs(Number(block.positiveMarks) || 0);
  const negMarks = Math.abs(Number(block.negativeMarks) || 0);
  const blockTotalMarks = Math.round(count * posMarks * 100) / 100;
  const blockDurationLabel = formatDuration(count * duration);

  const countId = `questionCount-${index}`;
  const durationId = `duration-${index}`;
  const posId = `positiveMarks-${index}`;
  const negId = `negativeMarks-${index}`;
  const hasBlockError = Boolean(
    errors[countId] ||
      errors[durationId] ||
      errors[posId] ||
      errors[negId] ||
      errors[`options-${index}`] ||
      errors[`left-count-${index}`]
  );

  // A block with an error stays open, so links to the field have somewhere to go.
  if (collapsed && hasBlockError) setCollapsed(false);

  const summary = [
    `${count} ${count === 1 ? "Q" : "Qs"}`,
    blockDurationLabel,
    `+${blockTotalMarks} marks`,
    ...(negMarks > 0 ? [`-${negMarks}/wrong`] : []),
  ].join(" · ");
  const inputProps = { index, onChange, onBlur, disabled };

  return (
    <div
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 260px" }}
      className={cn(
        card,
        "@container",
        "p-5 sm:p-6 shadow-md transition duration-200",
        hasBlockError ? "border-red-500/50" : "border-border/80"
      )}
    >
      <QuestionBlockHeader
        index={index}
        totalBlocks={totalBlocks}
        typeLabel={typeMeta.label}
        summary={summary}
        hasError={hasBlockError}
        canCollapse={!hasBlockError}
        collapsed={collapsed}
        onToggle={() => setCollapsed((prev) => !prev)}
        canDuplicate={canDuplicate}
        onDuplicate={onDuplicate}
        onMove={onMove}
        onRemove={onRemove}
        disabled={disabled}
      />

      {!collapsed && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 @sm:grid-cols-2 gap-4">
            <div>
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
              label="Number of Questions"
              field="questionCount"
              value={block.questionCount}
              error={errors[countId]}
              inputMode="numeric"
              min={ASSESSMENT_LIMITS.MIN_QUESTIONS}
              max={ASSESSMENT_LIMITS.MAX_QUESTIONS}
              step="1"
              required
            />
          </div>

          <div className="grid grid-cols-1 @sm:grid-cols-2 gap-4">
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
              max={ASSESSMENT_LIMITS.MAX_DURATION}
              step="5"
              required
            >
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Duration presets">
                {DURATION_PRESETS.map((preset) => {
                  const isActive = Number(block.durationPerQuestion) === preset.seconds;
                  return (
                    <button
                      key={preset.seconds}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => onChange(index, "durationPerQuestion", String(preset.seconds))}
                      disabled={disabled}
                      className={cn(
                        "min-h-11 sm:min-h-7 rounded-md border px-2 text-xs font-medium transition cursor-pointer disabled:opacity-50",
                        isActive
                          ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                          : "border-border bg-input text-muted-foreground hover:text-foreground hover:border-indigo-500/40",
                        focusRing
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {formatDuration(duration)} per question · {blockDurationLabel} for this block
              </p>
            </BlockInputField>

            <div>
              <BlockTypeFields
                block={block}
                index={index}
                errors={errors}
                onChange={onChange}
                onBlur={onBlur}
                disabled={disabled}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 @sm:grid-cols-2 gap-4 pt-3 border-t border-border/50">
            <BlockInputField
              {...inputProps}
              id={posId}
              label="Positive Marks (Per Correct)"
              field="positiveMarks"
              value={block.positiveMarks}
              error={errors[posId]}
              inputMode="decimal"
              min="0.25"
              max={ASSESSMENT_LIMITS.MAX_MARKS}
              step="0.25"
              required
            />

            <BlockInputField
              {...inputProps}
              id={negId}
              label="Negative Marks (Deduction)"
              field="negativeMarks"
              value={block.negativeMarks ?? 0}
              error={errors[negId]}
              type="text"
              inputMode="decimal"
              placeholder="-0.25 (or 0)"
            >
              <p className="mt-1 text-xs text-muted-foreground">
                Deduction on incorrect answer (e.g. -0.25). Use 0 for no penalty.
              </p>
            </BlockInputField>
          </div>
        </div>
      )}
    </div>
  );
}
