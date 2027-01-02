import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";
import { formatAverage } from "@/utils/analytics.js";

export default function AdminAnalyticsKpis({
  assessments,
  attempts,
  executionRate,
}) {
  return (
    /* Primary KPI Grid */
    <DashboardStatGrid columns={4}>
      <DashboardStatCard
        label="Total Assessments"
        value={assessments.total}
      />
      <DashboardStatCard
        label="In Use"
        value={`${executionRate}%`}
      />
      <DashboardStatCard
        label="Exam Attempts"
        value={attempts.total}
      />
      <DashboardStatCard
        label="Average Score"
        value={formatAverage(attempts.averageScore)}
      />
    </DashboardStatGrid>
  );
}
