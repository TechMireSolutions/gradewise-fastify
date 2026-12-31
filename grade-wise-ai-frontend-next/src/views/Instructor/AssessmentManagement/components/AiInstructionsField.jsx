import { FiCheck, FiPlus } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { Label, Textarea } from "@/components/ui/index.js";
import FormFieldError from "@/components/ui/FormFieldError.jsx";

/** Instructions for the AI, with a counter and phrases to add or remove with a click. */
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
  const text = String(value ?? "");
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
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label={suggestionsLabel}>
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
                "min-h-11 sm:min-h-8 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer disabled:opacity-50",
                isIncluded
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-border bg-input text-secondary-foreground hover:border-indigo-500/40 hover:text-foreground",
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
