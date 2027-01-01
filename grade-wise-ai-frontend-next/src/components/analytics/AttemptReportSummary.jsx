import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";
import { formatPercent } from "@/utils/analytics.js";
import { buildStudentReport } from "@/utils/studentReport.js";

function DetailList({ title, pairs }) {
  if (pairs.length === 0) return null;
  return (
    <section aria-label={title}>
      <h4 className="mb-2 text-sm font-semibold text-foreground">{title}</h4>
      <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-2">
        {pairs.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b border-border py-2 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 break-words text-end font-medium text-foreground tabular-nums">
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** What the first page of a student's PDF report says, for the teacher's screen. */
export default function AttemptReportSummary({ report }) {
  const { title, about, breakdown, comparison, note } = buildStudentReport({ report, isTeacherCopy: true });
  const { score, totalMarks, percentage, isPassed } = report.result;
  return (
    <div className="space-y-6">
      <DashboardStatGrid columns={isPassed == null ? 2 : 3} className="mb-0 sm:mb-0">
        <DashboardStatCard label="Marks" value={`${score} / ${totalMarks}`} />
        <DashboardStatCard label="Percentage" value={formatPercent(percentage)} />
        {isPassed != null && <DashboardStatCard label="Result" value={isPassed ? "Passed" : "Failed"} />}
      </DashboardStatGrid>
      {note && <p className="text-sm text-muted-foreground text-pretty">{note}</p>}
      <DetailList title="Details" pairs={[["Assessment", title], ...about]} />
      <DetailList title="How the marks came about" pairs={breakdown} />
      <DetailList title="Comparison with the class" pairs={comparison} />
    </div>
  );
}
