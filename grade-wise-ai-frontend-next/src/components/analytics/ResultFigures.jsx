import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";
import { formatAverage, formatPercent } from "@/utils/analytics.js";

/** The main figures of any group of results. `isOwn` is for a student's own, where counting students says nothing. */
export default function ResultFigures({ figures, isOwn = false, className }) {
  // Most assessments have no pass mark.
  const hasPassRate = figures.passRate != null;
  return (
    <>
      <DashboardStatGrid columns={2 + Number(hasPassRate) + Number(!isOwn)} className={className}>
        <DashboardStatCard label="Average" value={formatAverage(figures.average)} />
        {hasPassRate && <DashboardStatCard label="Pass rate" value={formatPercent(figures.passRate)} />}
        <DashboardStatCard label="Finished assessments" value={figures.completed} />
        {!isOwn && <DashboardStatCard label="Students with results" value={figures.studentCount} />}
      </DashboardStatGrid>
      {figures.grading > 0 && (
        <p className="mb-6 text-sm text-muted-foreground">
          {figures.grading === 1 ? "1 result is" : `${figures.grading} results are`} still being graded and not in the average yet.
        </p>
      )}
    </>
  );
}
