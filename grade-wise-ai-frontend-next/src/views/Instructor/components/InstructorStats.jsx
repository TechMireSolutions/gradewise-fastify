import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";

export default function InstructorStats({ overview, loading = false }) {
  const statsData = [
    {
      value: overview?.assessments ?? null,
      label: "Total Assessments",
    },
    {
      value: overview?.executedAssessments ?? null,
      label: "Assessments in Use",
    },
    {
      value: overview?.totalStudents ?? null,
      label: "Enrolled Students",
    },
    {
      value: overview?.completedAttempts ?? null,
      label: "Completed Attempts",
    },
  ];

  return (
    <DashboardStatGrid columns={4}>
      {statsData.map((stat) => (
        <DashboardStatCard key={stat.label} {...stat} loading={loading} />
      ))}
    </DashboardStatGrid>
  );
}
