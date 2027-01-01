import { cn } from "@/lib/cn.js";
import { examTextSmall } from "@/lib/ui.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import FormulaText from "./FormulaText.jsx";
import { getCriterionName } from "@/utils/markingRules.js";
import { formatScore, getRubricStatusMeta } from "@/utils/questionResult.js";

export default function RubricBreakdown({
  rubricPoints = [],
  rubricBreakdown = null,
  className = "",
  lang,
}) {
  const points = Array.isArray(rubricPoints) ? rubricPoints : [];
  const criteria = Array.isArray(rubricBreakdown?.criteria) && rubricBreakdown.criteria.length > 0
    ? rubricBreakdown.criteria
    : null;

  if (!rubricBreakdown && points.length === 0) return null;

  return (
    <section
      className={cn("rounded-lg border border-border bg-input p-4", className)}
      aria-label="Rubric grading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <h4 className="text-xs font-semibold text-muted-foreground">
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
                <div className="min-w-0 flex-1">
                  <p className={cn("text-sm text-secondary-foreground break-words", examTextSmall)} dir="auto" lang={lang}>
                    <FormulaText text={getCriterionName({ key: criterion.key, name: criterion.criterion }, lang)} />
                  </p>
                  {criterion.description && (
                    <p className="mt-0.5 text-sm text-muted-foreground break-words">
                      <bdi>{criterion.description}</bdi>
                    </p>
                  )}
                  {criterion.comment && (
                    <p className={cn("text-xs text-muted-foreground mt-1 break-words", examTextSmall)} dir="auto" lang={lang}>
                      <FormulaText text={criterion.comment} />
                    </p>
                  )}
                </div>
                {criterion.maxMarks !== null && (
                  <span className="shrink-0 text-sm font-medium text-foreground tabular-nums">
                    {formatScore(criterion.marks, criterion.maxMarks)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}

      {points.length > 0 && (
        <div className={criteria ? "mt-3 border-t border-border pt-3" : ""}>
          {criteria && <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Facts to look for</p>}
          <ul className="space-y-1.5">
            {points.map((point, index) => (
              <li
                key={`${point}-${index}`}
                className="flex items-start gap-2 text-sm text-secondary-foreground"
              >
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0"
                />
                <span className={cn("break-words", examTextSmall)} dir="auto" lang={lang}>
                  <FormulaText text={point} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {rubricBreakdown?.feedback && (
        <p
          className={cn("mt-3 rounded-lg border border-border bg-card p-3 text-sm text-secondary-foreground break-words", examTextSmall)}
          dir="auto"
          lang={lang}
        >
          <FormulaText text={rubricBreakdown.feedback} />
        </p>
      )}
    </section>
  );
}
