import {
  FaPen,
  FaSchool,
  FaUserGraduate,
  FaChartLine,
} from "react-icons/fa";
import {
  DashboardSectionCard,
  DashboardQuickActions,
} from "@/components/dashboard/shared/index.js";

const quickActionsData = [
  {
    title: "Create Assessment",
    description: "Choose the question types and topics",
    icon: FaPen,
    link: "/instructor/assessments/create",
  },
  {
    title: "My Assessments",
    description: "Edit, enroll students and print papers",
    icon: FaSchool,
    link: "/instructor/assessments",
  },
  {
    title: "Add New Student",
    description: "Register one student or a whole list",
    icon: FaUserGraduate,
    link: "/instructor/students",
  },
  {
    title: "View Analytics",
    description: "See scores by student and by question",
    icon: FaChartLine,
    link: "/instructor/assessments/analytics",
  },
];

export default function InstructorQuickActions() {
  return (
    <DashboardSectionCard
      title="Quick Actions"
    >
      <DashboardQuickActions actions={quickActionsData} columns={4} />
    </DashboardSectionCard>
  );
}
