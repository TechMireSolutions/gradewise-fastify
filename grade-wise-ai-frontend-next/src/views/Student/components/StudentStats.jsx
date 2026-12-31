import {
  FaClipboardList,
  FaCheckCircle,
  FaClock,
} from "react-icons/fa";
import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";

export default function StudentStats({ stats, loading = false }) {
  const statsData = [
    {
      value: stats.total,
      label: "Total Assessments",
      icon: FaClipboardList,
      tone: "indigo",
    },
    {
      value: stats.completed,
      label: "Completed",
      icon: FaCheckCircle,
      tone: "emerald",
    },
    {
      value: stats.pending,
      label: "To do",
      icon: FaClock,
      tone: "amber",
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
