import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";

export default function SuperAdminAnalyticsKpis({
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
        value={`${attempts.averageScore}%`}
      />
    </DashboardStatGrid>
  );
}
