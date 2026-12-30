"use client";

import { Input, Label } from "@/components/ui/index.js";
import FormFieldError from "@/components/ui/FormFieldError.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";

export default function BlockTypeFields({
  block,
  index,
  errors = {},
  onChange,
  onBlur,
  disabled = false,
}) {
  const { questionType, numOptions, leftCount, rightCount } = block;

  if (questionType === "multiple_choice") {
    const fieldId = `options-${index}`;
    return (
      <div>
        <Label htmlFor={fieldId}>Options per Question</Label>
        <Input
          type="number"
          inputMode="numeric"
          id={fieldId}
          name={`numOptions-${index}`}
          hasIcon={false}
          min={ASSESSMENT_LIMITS.MIN_OPTIONS}
          max={ASSESSMENT_LIMITS.MAX_OPTIONS}
          step="1"
          value={numOptions ?? ""}
          error={Boolean(errors[fieldId])}
          aria-describedby={errors[fieldId] ? `${fieldId}-error` : undefined}
          onChange={(e) => onChange(index, "numOptions", e.target.value)}
          onBlur={() => onBlur?.(index, "numOptions")}
          disabled={disabled}
          required
        />
        <p className="mt-1 text-xs text-muted-foreground">
          Standard is 4 choices (A, B, C, D). Range: {ASSESSMENT_LIMITS.MIN_OPTIONS}–{ASSESSMENT_LIMITS.MAX_OPTIONS}.
        </p>
        <FormFieldError id={`${fieldId}-error`} message={errors[fieldId]} />
      </div>
    );
  }

  if (questionType === "matching") {
    const fieldId = `left-count-${index}`;
    const pairCount = leftCount ?? rightCount ?? 4;
    return (
      <div>
        <Label htmlFor={fieldId}>Matching Pairs (Left ↔ Right)</Label>
        <Input
          type="number"
          inputMode="numeric"
          id={fieldId}
          name={`leftCount-${index}`}
          hasIcon={false}
          min={ASSESSMENT_LIMITS.MIN_PAIRS}
          max={ASSESSMENT_LIMITS.MAX_PAIRS}
          step="1"
          value={pairCount}
          error={Boolean(errors[fieldId])}
          aria-describedby={errors[fieldId] ? `${fieldId}-error` : undefined}
          onChange={(e) => onChange(index, "leftCount", e.target.value)}
          onBlur={() => onBlur?.(index, "leftCount")}
          disabled={disabled}
          required
        />
        <p className="mt-1 text-xs text-muted-foreground text-pretty">
          Equal items on both sides (1-to-1 pairs) — each left item matches one right item.
        </p>
        <FormFieldError id={`${fieldId}-error`} message={errors[fieldId]} />
      </div>
    );
  }

  if (questionType === "short_answer") {
    return (
      <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 text-pretty">
        AI will generate conceptual short-answer questions and evaluate key semantic phrases upon submission.
      </div>
    );
  }

  if (questionType === "true_false") {
    return (
      <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3.5 text-xs text-amber-700 dark:text-amber-300 text-pretty">
        AI will generate factual statements requiring True or False evaluation.
      </div>
    );
  }

  if (questionType === "fill_in_the_blank") {
    return (
      <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-3.5 text-xs text-violet-700 dark:text-violet-300 text-pretty">
        AI will generate single-blank statements requiring exact or close terminology matches.
      </div>
    );
  }

  return null;
}
