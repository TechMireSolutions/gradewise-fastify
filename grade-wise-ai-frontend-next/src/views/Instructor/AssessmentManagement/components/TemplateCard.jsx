import { FiCheck } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { computeAssessmentSummary } from "../utils/assessmentSummary.js";

/** Fills the form with a template. `children` are buttons shown beside it. */
export default function TemplateCard({ label, description, blocks, isActive, onApply, disabled, children }) {
  const { totalQuestions, formattedDuration } = computeAssessmentSummary({}, blocks);
  return (
    <div
      className={cn(
        "flex items-start rounded-xl border transition duration-150",
        isActive
          ? "border-indigo-500 bg-indigo-500/10 shadow-sm"
          : "border-border bg-input hover:border-indigo-500/40 hover:bg-indigo-500/5"
      )}
    >
      <button
        type="button"
        aria-pressed={isActive}
        onClick={onApply}
        disabled={disabled}
        className={cn(
          "min-h-11 min-w-0 flex-1 cursor-pointer self-stretch rounded-xl p-4 text-start text-foreground disabled:cursor-not-allowed disabled:opacity-50",
          focusRing
        )}
      >
        <span className="mb-1 flex items-start justify-between gap-2">
          <span dir="auto" className="min-w-0 break-words text-sm font-bold text-balance">
            {label}
          </span>
          {isActive && (
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white">
              <FiCheck className="h-3 w-3" aria-hidden="true" />
            </span>
          )}
        </span>
        <span className="mb-2.5 block text-xs text-muted-foreground text-pretty">{description}</span>
        <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-semibold text-secondary-foreground">
          {totalQuestions} Qs · {formattedDuration}
        </span>
      </button>
      {children}
    </div>
  );
}
