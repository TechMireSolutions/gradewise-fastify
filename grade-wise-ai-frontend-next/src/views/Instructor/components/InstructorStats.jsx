import {
  FaClipboardList,
  FaChartBar,
  FaUsers,
  FaCheckCircle,
} from "react-icons/fa";
import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";

export default function InstructorStats({ overview, loading = false }) {
  const statsData = [
    {
      value: overview?.assessments ?? null,
      label: "Total Assessments",
      icon: FaClipboardList,
      tone: "indigo",
    },
    {
      value: overview?.executedAssessments ?? null,
      label: "Assessments in Use",
      icon: FaChartBar,
      tone: "amber",
    },
    {
      value: overview?.totalStudents ?? null,
      label: "Enrolled Students",
      icon: FaUsers,
      tone: "sky",
    },
    {
      value: overview?.completedAttempts ?? null,
      label: "Completed Attempts",
      icon: FaCheckCircle,
      tone: "emerald",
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
