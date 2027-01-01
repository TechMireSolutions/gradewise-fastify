"use client";

import { cn } from "@/lib/cn.js";
import { card, focusRing, iconBadge } from "@/lib/ui.js";
import { Input, Label } from "@/components/ui/index.js";
import { FaFileAlt } from "react-icons/fa";
import AiInstructionsField from "./AiInstructionsField.jsx";
import FormFieldError from "@/components/ui/FormFieldError.jsx";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { ATTEMPT_PRESETS, PROMPT_DIRECTIVE_CHIPS } from "../utils/aiSuggestions.js";

export default function AssessmentMetadataCard({
  title = "",
  maxAttempts = 1,
  prompt = "",
  errors = {},
  onChange,
  onBlur,
  onToggleDirective,
  disabled = false,
  /** Someone else decides the title and the attempts. */
  isAssigned = false,
  titlePlaceholder = "e.g., Computer Systems Final Exam",
}) {
  const titleLength = String(title || "").length;

  const setAttempts = (value) => {
    onChange?.({ target: { name: "maxAttempts", value: String(value) } });
  };

  return (
    <div className={cn(card, "@container", "overflow-hidden")}>
      <div className="px-6 py-4 border-b border-border bg-input flex items-center gap-3">
        <div className={iconBadge}>
          <FaFileAlt className="text-base" aria-hidden="true" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-foreground text-balance">Assessment Details</h2>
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
              disabled={disabled || isAssigned}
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
              disabled={disabled || isAssigned}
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
                    disabled={disabled || isAssigned}
                    className={cn(
                      "min-h-11 sm:min-h-8 min-w-11 sm:min-w-8 rounded-md border px-2.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50",
                      active
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border bg-input text-muted-foreground hover:text-foreground hover:border-primary/40",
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
        <AiInstructionsField
          id="prompt"
          name="prompt"
          label={
            <>
              AI Directives & Prompt{" "}
              <span className="text-muted-foreground font-normal">
                (Optional with a resource link, or when every block has its own instructions)
              </span>
            </>
          }
          value={prompt}
          maxLength={ASSESSMENT_LIMITS.MAX_PROMPT}
          suggestions={PROMPT_DIRECTIVE_CHIPS}
          suggestionsLabel="Quick directive suggestions"
          onToggleSuggestion={onToggleDirective}
          error={errors.prompt}
          onChange={onChange}
          onBlur={() => onBlur?.("prompt")}
          rows={4}
          placeholder="Provide instructions for question generation: focus areas, difficulty level, conceptual versus algorithmic balance..."
          disabled={disabled}
          className="min-h-[7rem]"
        />
      </div>
    </div>
  );
}
