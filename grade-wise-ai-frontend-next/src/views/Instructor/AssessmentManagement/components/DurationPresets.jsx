import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { DURATION_PRESETS } from "../utils/questionBlockTypes.js";

/** Common times per question, to pick with a click. */
export default function DurationPresets({ value, onChange, disabled }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label="Duration presets">
      {DURATION_PRESETS.map((preset) => {
        const isActive = Number(value) === preset.seconds;
        return (
          <button
            key={preset.seconds}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(preset.seconds)}
            disabled={disabled}
            className={cn(
              "min-h-11 sm:min-h-7 rounded-md border px-2 text-xs font-medium transition cursor-pointer disabled:opacity-50",
              isActive
                ? "border-primary bg-primary/10 text-primary"
                : "border-border bg-input text-muted-foreground hover:text-foreground hover:border-primary/40",
              focusRing
            )}
          >
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}
