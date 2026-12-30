"use client";

import { useState } from "react";
import { cn } from "@/lib/cn.js";
import { card, focusRing, iconBadge } from "@/lib/ui.js";
import { Input, Label, Select } from "@/components/ui/index.js";
import {
  FiTrash2,
  FiLayers,
  FiArrowUp,
  FiArrowDown,
  FiCopy,
  FiChevronDown,
  FiChevronUp,
} from "react-icons/fi";
import BlockTypeFields from "./BlockTypeFields.jsx";
import FormFieldError from "./FormFieldError.jsx";
import {
  ASSESSMENT_LIMITS,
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

  const isSingleBlock = totalBlocks <= 1;
  const isFirst = index === 0;
  const isLast = index === totalBlocks - 1;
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
      {/* Header */}
      <div
        className={cn(
          "flex flex-col @md:flex-row @md:items-center @md:justify-between gap-3",
          !collapsed && "pb-4 mb-5 border-b border-border/70"
        )}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={cn("p-2 shrink-0", iconBadge)}>
            <FiLayers className="text-white text-sm" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-base font-bold text-foreground">
                Block #{index + 1} · {typeMeta.label}
              </h3>
              {hasBlockError && (
                <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[11px] font-semibold text-red-700 dark:text-red-400">
                  Needs attention
                </span>
              )}
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              {count} {count === 1 ? "Q" : "Qs"} · {blockDurationLabel} · +{blockTotalMarks} marks
              {negMarks > 0 ? ` · -${negMarks}/wrong` : ""}
            </p>
          </div>
        </div>

        {/* Dynamic Block Controls */}
        <div className="flex items-center gap-1 self-end @md:self-auto shrink-0">
          {onMove && (
            <>
              <button
                type="button"
                onClick={() => onMove(index, -1)}
                disabled={disabled || isFirst}
                aria-label={`Move question block ${index + 1} up`}
                title="Move up"
                className={cn(
                  "min-h-11 min-w-11 flex items-center justify-center rounded-xl text-secondary-foreground hover:text-foreground hover:bg-input transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                  focusRing
                )}
              >
                <FiArrowUp className="text-base" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onMove(index, 1)}
                disabled={disabled || isLast}
                aria-label={`Move question block ${index + 1} down`}
                title="Move down"
                className={cn(
                  "min-h-11 min-w-11 flex items-center justify-center rounded-xl text-secondary-foreground hover:text-foreground hover:bg-input transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                  focusRing
                )}
              >
                <FiArrowDown className="text-base" aria-hidden="true" />
              </button>
            </>
          )}

          {onDuplicate && (
            <button
              type="button"
              onClick={() => onDuplicate(index)}
              disabled={disabled || !canDuplicate}
              aria-label={`Duplicate question block ${index + 1}`}
              title={canDuplicate ? "Duplicate block" : `Maximum ${ASSESSMENT_LIMITS.MAX_BLOCKS} blocks`}
              className={cn(
                "min-h-11 min-w-11 flex items-center justify-center rounded-xl text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/10 transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed",
                focusRing
              )}
            >
              <FiCopy className="text-base" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? `Expand question block ${index + 1}` : `Collapse question block ${index + 1}`}
            title={collapsed ? "Expand block" : "Collapse block"}
            className={cn(
              "min-h-11 min-w-11 flex items-center justify-center rounded-xl text-secondary-foreground hover:text-foreground hover:bg-input transition cursor-pointer",
              focusRing
            )}
          >
            {collapsed ? (
              <FiChevronDown className="text-base" aria-hidden="true" />
            ) : (
              <FiChevronUp className="text-base" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onRemove(index)}
            disabled={disabled || isSingleBlock}
            aria-label={`Remove question block ${index + 1}`}
            title={isSingleBlock ? "Must keep at least one block" : "Remove block"}
            className={cn(
              "min-h-11 min-w-11 flex items-center justify-center rounded-xl transition duration-200",
              isSingleBlock
                ? "opacity-30 cursor-not-allowed text-muted-foreground"
                : "text-red-700 dark:text-red-400 hover:bg-red-500/10 active:scale-95 cursor-pointer",
              focusRing
            )}
          >
            <FiTrash2 className="text-base" aria-hidden="true" />
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-4">
          {/* Row 1: Question Type & Question Count */}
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

            <div>
              <Label htmlFor={countId}>Number of Questions</Label>
              <Input
                type="number"
                inputMode="numeric"
                id={countId}
                name={countId}
                hasIcon={false}
                min={ASSESSMENT_LIMITS.MIN_QUESTIONS}
                max={ASSESSMENT_LIMITS.MAX_QUESTIONS}
                step="1"
                value={block.questionCount ?? ""}
                error={Boolean(errors[countId])}
                aria-describedby={errors[countId] ? `${countId}-error` : undefined}
                onChange={(e) => onChange(index, "questionCount", e.target.value)}
                onBlur={() => onBlur?.(index, "questionCount")}
                disabled={disabled}
                required
              />
              <FormFieldError id={`${countId}-error`} message={errors[countId]} />
            </div>
          </div>

          {/* Row 2: Duration per Question & Type Specific Fields */}
          <div className="grid grid-cols-1 @sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor={durationId}>Time per Question (seconds)</Label>
              <Input
                type="number"
                inputMode="numeric"
                id={durationId}
                name={`durationPerQuestion-${index}`}
                hasIcon={false}
                min={ASSESSMENT_LIMITS.MIN_DURATION}
                max={ASSESSMENT_LIMITS.MAX_DURATION}
                step="5"
                value={block.durationPerQuestion ?? ""}
                error={Boolean(errors[durationId])}
                aria-describedby={errors[durationId] ? `${durationId}-error` : undefined}
                onChange={(e) => onChange(index, "durationPerQuestion", e.target.value)}
                onBlur={() => onBlur?.(index, "durationPerQuestion")}
                disabled={disabled}
                required
              />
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
              <FormFieldError id={`${durationId}-error`} message={errors[durationId]} />
            </div>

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

          {/* Row 3: Marks Configuration */}
          <div className="grid grid-cols-1 @sm:grid-cols-2 gap-4 pt-3 border-t border-border/50">
            <div>
              <Label htmlFor={posId}>Positive Marks (Per Correct)</Label>
              <Input
                type="number"
                inputMode="decimal"
                id={posId}
                name={posId}
                hasIcon={false}
                min="0.25"
                max={ASSESSMENT_LIMITS.MAX_MARKS}
                step="0.25"
                value={block.positiveMarks ?? ""}
                error={Boolean(errors[posId])}
                aria-describedby={errors[posId] ? `${posId}-error` : undefined}
                onChange={(e) => onChange(index, "positiveMarks", e.target.value)}
                onBlur={() => onBlur?.(index, "positiveMarks")}
                disabled={disabled}
                required
              />
              <FormFieldError id={`${posId}-error`} message={errors[posId]} />
            </div>

            <div>
              <Label htmlFor={negId}>Negative Marks (Deduction)</Label>
              <Input
                type="text"
                id={negId}
                name={negId}
                inputMode="decimal"
                hasIcon={false}
                placeholder="-0.25 (or 0)"
                value={block.negativeMarks ?? 0}
                error={Boolean(errors[negId])}
                aria-describedby={errors[negId] ? `${negId}-error` : undefined}
                onChange={(e) => onChange(index, "negativeMarks", e.target.value)}
                onBlur={() => onBlur?.(index, "negativeMarks")}
                disabled={disabled}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Deduction on incorrect answer (e.g. -0.25). Use 0 for no penalty.
              </p>
              <FormFieldError id={`${negId}-error`} message={errors[negId]} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
