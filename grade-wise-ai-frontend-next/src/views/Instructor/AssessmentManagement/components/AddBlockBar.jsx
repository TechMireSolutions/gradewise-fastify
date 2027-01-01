import { FiPlus } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { btnSm, focusRing } from "@/lib/ui.js";
import { ASSESSMENT_LIMITS } from "@/config/assessmentRules.js";
import { QUESTION_TYPE_LIST } from "../utils/questionBlockTypes.js";

/** A button for each question type. `onAdd` gets the type. */
export default function AddBlockBar({ label, canAdd, onAdd, disabled }) {
  return (
    <div role="group" aria-label={label} className="rounded-lg border border-dashed border-border bg-input/60 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-muted-foreground">{label}</span>
        {!canAdd && (
          <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
            Maximum {ASSESSMENT_LIMITS.MAX_BLOCKS} blocks reached
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {QUESTION_TYPE_LIST.map((typeMeta) => (
          <button
            key={typeMeta.value}
            type="button"
            onClick={() => onAdd(typeMeta.value)}
            disabled={disabled || !canAdd}
            className={cn(btnSm.secondary, "disabled:opacity-40", focusRing)}
          >
            <span className={cn("h-2 w-2 rounded-full shrink-0", typeMeta.barClass)} aria-hidden="true" />
            <FiPlus className="text-sm" aria-hidden="true" />
            {typeMeta.label}
          </button>
        ))}
      </div>
    </div>
  );
}
