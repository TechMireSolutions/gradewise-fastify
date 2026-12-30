"use client";

import { cn } from "@/lib/cn.js";
import { card, focusRing, iconBadge } from "@/lib/ui.js";
import { Input, Label, Textarea } from "@/components/ui/index.js";
import { FaFileAlt } from "react-icons/fa";
import { FiPlus, FiCheck } from "react-icons/fi";
import FormFieldError from "@/components/ui/FormFieldError.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { ATTEMPT_PRESETS, PROMPT_DIRECTIVE_CHIPS } from "../utils/assessmentBuilderUtils.js";

export default function AssessmentMetadataCard({
  title = "",
  maxAttempts = 1,
  prompt = "",
  errors = {},
  onChange,
  onBlur,
  onToggleDirective,
  disabled = false,
  titlePlaceholder = "e.g., Computer Systems Final Exam",
}) {
  const titleLength = String(title || "").length;
  const promptLength = String(prompt || "").length;

  const setAttempts = (value) => {
    onChange?.({ target: { name: "maxAttempts", value: String(value) } });
  };

  return (
    <div className={cn(card, "@container", "shadow-2xl overflow-hidden")}>
      <div className="px-6 py-4 border-b border-border bg-input flex items-center gap-3">
        <div className={cn("p-2.5 rounded-xl", iconBadge)}>
          <FaFileAlt className="text-white text-base" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-foreground text-balance">Assessment Details</h2>
          <p className="text-xs text-muted-foreground text-pretty">
            Set the title, attempt limit, and AI generation directives
          </p>
        </div>
      </div>

      <div className="p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 @md:grid-cols-3 gap-5">
          {/* Title */}
          <div className="@md:col-span-2">
            <div className="flex items-center justify-between gap-2 mb-1">
              <Label htmlFor="title" className="mb-0">
                Assessment Title{" "}
                <span className="text-red-700 dark:text-red-400" aria-hidden="true">
                  *
                </span>
              </Label>
              <span
                className={cn(
                  "text-xs tabular-nums",
                  titleLength > ASSESSMENT_LIMITS.MAX_TITLE
                    ? "text-red-700 dark:text-red-400 font-semibold"
                    : "text-muted-foreground"
                )}
              >
                {titleLength} / {ASSESSMENT_LIMITS.MAX_TITLE}
              </span>
            </div>
            <Input
              type="text"
              name="title"
              id="title"
              hasIcon={false}
              maxLength={ASSESSMENT_LIMITS.MAX_TITLE}
              value={title}
              error={Boolean(errors.title)}
              aria-describedby={errors.title ? "title-error" : undefined}
              onChange={onChange}
              onBlur={() => onBlur?.("title")}
              placeholder={titlePlaceholder}
              required
              disabled={disabled}
            />
            <FormFieldError id="title-error" message={errors.title} />
          </div>

          {/* Attempts */}
          <div className="@md:col-span-1">
            <Label htmlFor="maxAttempts">Number of Attempts</Label>
            <Input
              type="number"
              inputMode="numeric"
              name="maxAttempts"
              id="maxAttempts"
              hasIcon={false}
              min={ASSESSMENT_LIMITS.MIN_ATTEMPTS}
              max={ASSESSMENT_LIMITS.MAX_ATTEMPTS}
              step="1"
              value={maxAttempts}
              error={Boolean(errors.maxAttempts)}
              aria-describedby={errors.maxAttempts ? "maxAttempts-hint maxAttempts-error" : "maxAttempts-hint"}
              onChange={onChange}
              onBlur={() => onBlur?.("maxAttempts")}
              required
              disabled={disabled}
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ATTEMPT_PRESETS.map((preset) => {
                const active = Number(maxAttempts) === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setAttempts(preset)}
                    disabled={disabled}
                    className={cn(
                      "min-h-11 sm:min-h-8 min-w-11 sm:min-w-8 rounded-lg border px-2.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50",
                      active
                        ? "border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                        : "border-border bg-input text-muted-foreground hover:text-foreground hover:border-indigo-500/40",
                      focusRing
                    )}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
            <p id="maxAttempts-hint" className="mt-1 text-xs text-muted-foreground">
              Allowed per student ({ASSESSMENT_LIMITS.MIN_ATTEMPTS}–{ASSESSMENT_LIMITS.MAX_ATTEMPTS})
            </p>
            <FormFieldError id="maxAttempts-error" message={errors.maxAttempts} />
          </div>
        </div>

        {/* AI Directives & Prompt */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="prompt" className="mb-0">
              AI Directives & Prompt{" "}
              <span className="text-muted-foreground font-normal">
                (Optional if using resource links)
              </span>
            </Label>
            <span
              className={cn(
                "text-xs tabular-nums",
                promptLength > ASSESSMENT_LIMITS.MAX_PROMPT
                  ? "text-red-700 dark:text-red-400 font-semibold"
                  : "text-muted-foreground"
              )}
            >
              {promptLength} / {ASSESSMENT_LIMITS.MAX_PROMPT}
            </span>
          </div>

          {onToggleDirective && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Quick directive suggestions">
              {PROMPT_DIRECTIVE_CHIPS.map((chip) => {
                const isIncluded = String(prompt || "").includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    aria-pressed={isIncluded}
                    disabled={disabled}
                    onClick={() => onToggleDirective(chip)}
                    className={cn(
                      "min-h-11 sm:min-h-8 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-50",
                      isIncluded
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                        : "border-border bg-input text-secondary-foreground hover:border-indigo-500/40 hover:text-foreground",
                      focusRing
                    )}
                  >
                    {isIncluded ? (
                      <FiCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <FiPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span className="text-start">{chip}</span>
                  </button>
                );
              })}
            </div>
          )}

          <Textarea
            name="prompt"
            id="prompt"
            value={prompt}
            error={Boolean(errors.prompt)}
            aria-describedby={errors.prompt ? "prompt-error" : undefined}
            maxLength={ASSESSMENT_LIMITS.MAX_PROMPT}
            onChange={onChange}
            onBlur={() => onBlur?.("prompt")}
            rows={4}
            placeholder="Provide instructions for question generation: focus areas, difficulty level, conceptual versus algorithmic balance..."
            disabled={disabled}
            className="w-full [field-sizing:content] min-h-[7rem] max-h-[22rem]"
          />
          <FormFieldError id="prompt-error" message={errors.prompt} />
        </div>
      </div>
    </div>
  );
}
