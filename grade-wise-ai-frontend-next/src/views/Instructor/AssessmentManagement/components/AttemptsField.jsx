import { FormFieldError, Input, Label } from "@/components/ui/index.js";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { ATTEMPT_PRESETS } from "../utils/aiSuggestions.js";

/** How many times each student can take the assessment. */
export default function AttemptsField({ value, error, onChange, onBlur, disabled }) {
  return (
    <div>
      <Label htmlFor="maxAttempts">Number of Attempts</Label>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-20 sm:w-28">
          <Input
            type="number"
            inputMode="numeric"
            name="maxAttempts"
            id="maxAttempts"
            hasIcon={false}
            min={ASSESSMENT_LIMITS.MIN_ATTEMPTS}
            max={ASSESSMENT_LIMITS.MAX_ATTEMPTS}
            step="1"
            value={value}
            error={Boolean(error)}
            aria-describedby={error ? "maxAttempts-hint maxAttempts-error" : "maxAttempts-hint"}
            onChange={onChange}
            onBlur={() => onBlur("maxAttempts")}
            required
            disabled={disabled}
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Common numbers of attempts">
          {ATTEMPT_PRESETS.map((preset) => {
            const isActive = Number(value) === preset;
            return (
              <button
                key={preset}
                type="button"
                aria-pressed={isActive}
                onClick={() => onChange({ target: { name: "maxAttempts", value: String(preset) } })}
                disabled={disabled}
                className={cn(
                  "min-h-11 min-w-11 cursor-pointer rounded-md border px-2.5 text-xs font-semibold transition disabled:opacity-50",
                  isActive
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-input text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  focusRing
                )}
              >
                {preset}
              </button>
            );
          })}
        </div>
      </div>
      <p id="maxAttempts-hint" className="mt-1 text-xs text-muted-foreground">
        Allowed per student ({ASSESSMENT_LIMITS.MIN_ATTEMPTS}–{ASSESSMENT_LIMITS.MAX_ATTEMPTS})
      </p>
      <FormFieldError id="maxAttempts-error" message={error} />
    </div>
  );
}
