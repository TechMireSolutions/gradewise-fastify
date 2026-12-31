import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";

export default function StudentStats({ stats, loading = false }) {
  const statsData = [
    {
      value: stats.total,
      label: "Total Assessments",
    },
    {
      value: stats.completed,
      label: "Completed",
    },
    {
      value: stats.pending,
      label: "To do",
    },
  ];

  return (
    <DashboardStatGrid columns={3}>
      {statsData.map((stat) => (
        <DashboardStatCard key={stat.label} {...stat} loading={loading} />
      ))}
    </DashboardStatGrid>
  );
}
