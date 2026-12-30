import {
  FaChartLine,
  FaUsers,
  FaShieldAlt,
  FaBolt,
} from "react-icons/fa";

export const FEATURES = [
  {
    Icon: FaBolt,
    title: "AI-Powered Grading",
    description: "Intelligent automated grading that understands context and delivers explainable feedback.",
    iconBg: "from-teal-500 to-cyan-500",
    shadowColor: "shadow-teal-500/25",
  },
  {
    Icon: FaChartLine,
    title: "Learning Analytics",
    description: "Track student progress, spot knowledge gaps, and guide instruction with data-driven insights.",
    iconBg: "from-indigo-500 to-violet-600",
    shadowColor: "shadow-indigo-500/25",
  },
  {
    Icon: FaUsers,
    title: "Built for Every Role",
    description: "Purpose-built portals for administrators, instructors, and students in one platform.",
    iconBg: "from-emerald-500 to-teal-600",
    shadowColor: "shadow-emerald-500/25",
  },
  {
    Icon: FaShieldAlt,
    title: "Secure by Design",
    description: "Enterprise-grade security with role-based access and privacy-first assessment workflows.",
    iconBg: "from-sky-500 to-indigo-600",
    shadowColor: "shadow-sky-500/25",
  },
];

export const BENEFITS = [
  "Save 10+ hours per week on grading",
  "Instant, explainable feedback for learners",
  "Actionable analytics for every classroom",
  "Designed for modern education teams",
];
