import { focusRing } from "@/lib/ui.js";
import { cn } from "@/lib/cn.js";

/** The hint, progress count and reset buttons above the matching board. */
export default function MatchingToolbar({
  t,
  isPreview,
  matchedCount,
  correctCount,
  total,
  onShowAnswers,
  onReset,
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
      <p className="text-xs text-muted-foreground">
        {t("matchingHint")}
      </p>
      <div className="flex items-center gap-2">
        {(!isPreview || matchedCount > 0) && (
          <span className="rounded-lg border border-border bg-input px-2.5 py-1 text-xs font-medium text-secondary-foreground tabular-nums">
            {isPreview ? `${correctCount}/${total} correct` : `${matchedCount}/${total}`}
          </span>
        )}
        {isPreview && onShowAnswers && (
          <button
            type="button"
            onClick={onShowAnswers}
            className={cn(
              "rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 min-h-11 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20 transition cursor-pointer",
              focusRing
            )}
          >
            {t("showAnswers")}
          </button>
        )}
        {matchedCount > 0 && (
          <button
            type="button"
            onClick={onReset}
            className={cn(
              "rounded-xl border border-border bg-input px-3 min-h-11 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-surface-elevated transition cursor-pointer",
              focusRing
            )}
          >
            {t("resetMatches")}
          </button>
        )}
      </div>
    </div>
  );
}
