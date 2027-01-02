import { useState } from "react";
import { FiCheck, FiChevronDown, FiChevronUp, FiPlus } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { Label, Textarea } from "@/components/ui/index.js";
import FormFieldError from "@/components/ui/FormFieldError.jsx";

/** Instructions for the AI, with a counter and phrases to add or remove with a click. A phone shows the phrases on request. */
export default function AiInstructionsField({
  id,
  label,
  value,
  maxLength,
  suggestions,
  suggestionsLabel = "Quick suggestions",
  onToggleSuggestion,
  error,
  hint,
  className,
  disabled,
  ...textareaProps
}) {
  const [isListOpen, setIsListOpen] = useState(false);
  const text = String(value ?? "");
  const listId = `${id}-suggestions`;
  const Chevron = isListOpen ? FiChevronUp : FiChevronDown;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id} className="mb-0">
          {label}
        </Label>
        <span
          className={cn(
            "text-xs tabular-nums",
            text.length > maxLength ? "text-red-700 dark:text-red-400 font-semibold" : "text-muted-foreground"
          )}
        >
          {text.length} / {maxLength}
        </span>
        <button
          type="button"
          aria-expanded={isListOpen}
          aria-controls={listId}
          onClick={() => setIsListOpen((prev) => !prev)}
          disabled={disabled}
          className={cn(btnSm.secondary, "@md:hidden", focusRing)}
        >
          Suggestions
          <Chevron className="shrink-0" aria-hidden="true" />
        </button>
      </div>

      <div id={listId} className={cn("flex flex-wrap gap-2", !isListOpen && "@max-md:hidden")} role="group" aria-label={suggestionsLabel}>
        {suggestions.map((phrase) => {
          const isIncluded = text.includes(phrase);
          const Icon = isIncluded ? FiCheck : FiPlus;
          return (
            <button
              key={phrase}
              type="button"
              aria-pressed={isIncluded}
              disabled={disabled}
              onClick={() => onToggleSuggestion(phrase)}
              className={cn(
                "min-h-11 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-50",
                isIncluded
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-input text-secondary-foreground hover:border-primary/40 hover:text-foreground",
                focusRing
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="text-start">{phrase}</span>
            </button>
          );
        })}
      </div>

      <div>
        <Textarea
          id={id}
          dir="auto"
          value={text}
          error={Boolean(error)}
          aria-describedby={describedBy || undefined}
          maxLength={maxLength}
          disabled={disabled}
          className={cn("w-full [field-sizing:content] max-h-[22rem]", className)}
          {...textareaProps}
        />
        {hint && (
          <p id={`${id}-hint`} className="mt-1 text-xs text-muted-foreground">
            {hint}
          </p>
        )}
        <FormFieldError id={`${id}-error`} message={error} />
      </div>
    </div>
  );
}
