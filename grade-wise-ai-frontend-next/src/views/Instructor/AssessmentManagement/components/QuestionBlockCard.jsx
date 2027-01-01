"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import { Label, Select } from "@/components/ui/index.js";
import BlockTypeFields from "./BlockTypeFields.jsx";
import BlockAiOptions from "./BlockAiOptions.jsx";
import BlockInputField from "./BlockInputField.jsx";
import DurationPresets from "./DurationPresets.jsx";
import QuestionBlockHeader from "./QuestionBlockHeader.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { describeBlock, formatDuration, getBlockTotals } from "../utils/assessmentSummary.js";
import { QUESTION_TYPE_LIST, getTypeMeta } from "../utils/questionBlockTypes.js";

/** The first part of the id of every field that can have an error. */
const ERROR_FIELDS = ["questionCount", "duration", "options", "left-count", "positiveMarks", "negativeMarks", "pageFrom", "pageTo", "instructions"];

export default function QuestionBlockCard({
  block,
  index,
  totalBlocks,
  canDuplicate = true,
  hasPdfLink = false,
  pdfs = [],
  errors = {},
  onChange,
  onBlur,
  onDuplicate,
  onMove,
  onRemove,
  disabled = false,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const typeMeta = getTypeMeta(block.questionType);
  const countId = `questionCount-${index}`;
  const durationId = `duration-${index}`;
  const posId = `positiveMarks-${index}`;
  const negId = `negativeMarks-${index}`;
  const hasBlockError = ERROR_FIELDS.some((field) => errors[`${field}-${index}`]);

  // A block with an error stays open, so links to the field have somewhere to go.
  if (collapsed && hasBlockError) setCollapsed(false);

  const inputProps = { index, onChange, onBlur, disabled };

  return (
    <div
      id={`question-block-${index}`}
      role="group"
      aria-label={`Question block ${index + 1}`}
      tabIndex={-1}
      style={{ contentVisibility: "auto", containIntrinsicSize: "auto 260px" }}
      className={cn(
        card,
        "@container",
        "p-5 sm:p-6 transition duration-200",
        focusRing,
        hasBlockError ? "border-red-500/50" : "border-border/80"
      )}
    >
      <QuestionBlockHeader
        index={index}
        totalBlocks={totalBlocks}
        typeLabel={typeMeta.label}
        summary={describeBlock(block)}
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
              <DurationPresets
                value={block.durationPerQuestion}
                onChange={(seconds) => onChange(index, "durationPerQuestion", String(seconds))}
                disabled={disabled}
              />
              <p className="mt-1 text-xs text-muted-foreground tabular-nums">
                {formatDuration(block.durationPerQuestion)} per question · {formatDuration(getBlockTotals(block).seconds)} for this block
              </p>
              <p className="mt-1 text-xs text-muted-foreground text-pretty">
                Used to work out the exam&apos;s total time. Students can spend it on any question.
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
              min={ASSESSMENT_LIMITS.MIN_MARKS}
              max={ASSESSMENT_LIMITS.MAX_MARKS}
              step="any"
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

          <BlockAiOptions
            block={block}
            index={index}
            errors={errors}
            hasPdfLink={hasPdfLink}
            pdfs={pdfs}
            onChange={onChange}
            onBlur={onBlur}
            disabled={disabled}
          />
        </div>
      )}
    </div>
  );
}
