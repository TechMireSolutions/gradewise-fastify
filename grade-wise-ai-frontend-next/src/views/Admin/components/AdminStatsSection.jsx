import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";

export default function AdminStatsSection({ stats, totalUsers, loading = false }) {
  const cards = [
    { value: totalUsers, label: "Total Users", },
    { value: stats.admin, label: "Admins", },
    { value: stats.instructor, label: "Instructors", },
    { value: stats.student, label: "Students", },
    { value: stats.verified, label: "Verified", },
  ];

  return (
    <DashboardStatGrid columns={5}>
      {cards.map(({ value, label }) => (
        <DashboardStatCard
          key={label}
          label={label}
          value={value}
          loading={loading}
        />
      ))}
    </DashboardStatGrid>
  );
}
