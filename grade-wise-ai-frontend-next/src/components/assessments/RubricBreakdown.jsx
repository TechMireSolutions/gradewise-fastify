import { cn } from "@/lib/cn.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import FormulaText from "./FormulaText.jsx";
import { formatScore, getRubricStatusMeta } from "@/utils/questionResult.js";

export default function RubricBreakdown({
  rubricPoints = [],
  rubricBreakdown = null,
  className = "",
}) {
  const points = Array.isArray(rubricPoints) ? rubricPoints : [];
  const criteria = Array.isArray(rubricBreakdown?.criteria) && rubricBreakdown.criteria.length > 0
    ? rubricBreakdown.criteria
    : null;

  if (!rubricBreakdown && points.length === 0) return null;

  return (
    <section
      className={cn("rounded-xl border border-border bg-input p-4", className)}
      aria-label="Rubric grading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h4 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {rubricBreakdown ? "Rubric grading" : "Frozen rubric"}
        </h4>
        {rubricBreakdown && (
          <span className="text-xs font-semibold text-foreground tabular-nums">
            {formatScore(rubricBreakdown.awardedScore, rubricBreakdown.maxScore)} pts
          </span>
        )}
      </div>

      {criteria ? (
        <ul className="space-y-2.5">
          {criteria.map((criterion, index) => {
            const meta = getRubricStatusMeta(criterion.status);
            return (
              <li
                key={`${criterion.criterion}-${index}`}
                className="flex items-start gap-2.5"
              >
                <StatusBadge variant={meta.variant} size="sm" className="mt-0.5 shrink-0">
                  {meta.label}
                </StatusBadge>
                <div className="min-w-0">
                  <p className="text-sm text-secondary-foreground break-words" dir="auto">
                    <FormulaText text={criterion.criterion} />
                  </p>
                  {criterion.comment && (
                    <p className="text-xs text-muted-foreground mt-1 break-words" dir="auto">
                      <FormulaText text={criterion.comment} />
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="space-y-1.5">
          {points.map((point, index) => (
            <li
              key={`${point}-${index}`}
              className="flex items-start gap-2 text-sm text-secondary-foreground"
            >
              <span
                aria-hidden="true"
                className="mt-1.5 h-1.5 w-1.5 rounded-full bg-accent shrink-0"
              />
              <span className="break-words" dir="auto">
                <FormulaText text={point} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {rubricBreakdown?.feedback && (
        <p
          className="mt-3 rounded-xl border border-border bg-card p-3 text-sm text-secondary-foreground break-words"
          dir="auto"
        >
          <FormulaText text={rubricBreakdown.feedback} />
        </p>
      )}
    </section>
  );
}
