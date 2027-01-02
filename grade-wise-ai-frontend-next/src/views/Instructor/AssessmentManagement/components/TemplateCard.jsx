import { FiCheck } from "react-icons/fi";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import { summarizeTemplate } from "../utils/assessmentFormData.js";

const badge = "rounded-md border border-border bg-card px-2 py-0.5 text-xs font-medium text-secondary-foreground";

/** Fills the form with a template, and says what it sets. `children` are buttons shown beside it. */
export default function TemplateCard({ label, description, blocks, maxAttempts, isActive, onApply, disabled, children }) {
  const { totalQuestions, formattedDuration, penalties } = summarizeTemplate(blocks);
  return (
    <div
      className={cn(
        "flex items-start rounded-lg border transition duration-150",
        isActive
          ? "border-primary bg-primary/10"
          : "border-border bg-input hover:border-primary/40 hover:bg-primary/5"
      )}
    >
      <button
        type="button"
        aria-pressed={isActive}
        onClick={onApply}
        disabled={disabled}
        className={cn(
          "flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col self-stretch rounded-lg p-3 text-start @sm:p-4 text-foreground disabled:cursor-not-allowed disabled:opacity-50",
          focusRing
        )}
      >
        <span className="mb-1 flex items-start justify-between gap-2">
          <span dir="auto" className="min-w-0 break-words text-sm font-semibold text-balance">
            {label}
          </span>
          {isActive && (
            <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <FiCheck className="h-3 w-3" aria-hidden="true" />
            </span>
          )}
        </span>
        <span className="mb-2.5 block text-xs text-muted-foreground text-pretty">{description}</span>
        <span className="flex flex-wrap gap-1.5 tabular-nums">
          <span className={badge}>
            {totalQuestions} Qs · {formattedDuration}
          </span>
          {maxAttempts > 0 && (
            <span className={badge}>
              {maxAttempts} {Number(maxAttempts) === 1 ? "attempt" : "attempts"}
            </span>
          )}
          {penalties.map((penalty) => (
            <span key={penalty} className={badge}>
              {penalty}
            </span>
          ))}
        </span>
      </button>
      {children}
    </div>
  );
}
