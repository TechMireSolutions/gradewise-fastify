import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";

/** How the questions are divided among the types, and the marks among the thinking levels. */
export default function AssessmentBlueprintSummary({ summary }) {
  if (summary.typeBreakdown.length === 0) return null;
  return (
    <section aria-labelledby="question-mix-title" className={cn(card, "@container", "p-4 sm:p-6 space-y-5")}>
      <div className="space-y-2.5">
        <h2 id="question-mix-title" className="text-base font-semibold text-foreground">
          Question mix
        </h2>
        <div
          className="h-2.5 w-full overflow-hidden rounded-full bg-input border border-border flex"
          role="img"
          aria-label={summary.typeBreakdown
            .map((entry) => `${entry.label}: ${entry.questions} (${entry.percent}%)`)
            .join(", ")}
        >
          {summary.typeBreakdown.map((entry) => (
            <div
              key={entry.type}
              style={{ width: `${Math.max(entry.percent, 4)}%` }}
              className={cn("h-full border-e border-card last:border-e-0", entry.barClass)}
              title={`${entry.label}: ${entry.questions} Qs (${entry.marks} marks)`}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {summary.typeBreakdown.map((entry) => (
            <span
              key={entry.type}
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-input px-2.5 py-1 text-xs font-medium text-secondary-foreground"
            >
              <span className={cn("h-2 w-2 rounded-full", entry.barClass)} aria-hidden="true" />
              {entry.shortLabel}: {entry.questions} ({entry.percent}%)
            </span>
          ))}
        </div>
      </div>

      {summary.thinkingBreakdown.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-muted-foreground">Marks per thinking level</h3>
          <dl className="flex flex-wrap gap-2">
            {summary.thinkingBreakdown.map(({ value, label, marks }) => (
              <div
                key={value}
                className="flex gap-1.5 rounded-md border border-border bg-input px-2.5 py-1 text-xs font-medium text-secondary-foreground"
              >
                <dt>{label}:</dt>
                <dd className="tabular-nums">
                  {marks} ({Math.round((marks / summary.totalMarks) * 100)}%)
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
