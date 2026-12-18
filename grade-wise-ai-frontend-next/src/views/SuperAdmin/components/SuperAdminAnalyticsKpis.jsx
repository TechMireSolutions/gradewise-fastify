import { FaChartBar, FaClipboardList, FaCheckCircle, FaAward } from "react-icons/fa";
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
        icon={FaClipboardList}
        tone="indigo"
      />
      <DashboardStatCard
        label="Execution Rate"
        value={`${executionRate}%`}
        icon={FaCheckCircle}
        tone="emerald"
      />
      <DashboardStatCard
        label="Exam Attempts"
        value={attempts.total}
        icon={FaAward}
        tone="purple"
      />
      <DashboardStatCard
        label="Average Score"
        value={`${attempts.averageScore}%`}
        icon={FaChartBar}
        tone="rose"
      />
    </DashboardStatGrid>
  );
}
