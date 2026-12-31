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
    iconBg: "from-teal-700 to-cyan-700",
    shadowColor: "shadow-teal-500/25",
  },
  {
    Icon: FaChartLine,
    title: "Learning Analytics",
    description: "Track student progress, spot knowledge gaps, and guide instruction with data-driven insights.",
    iconBg: "from-indigo-600 to-violet-600",
    shadowColor: "shadow-indigo-500/25",
  },
  {
    Icon: FaUsers,
    title: "Built for Every Role",
    description: "Purpose-built portals for administrators, instructors, and students in one platform.",
    iconBg: "from-emerald-700 to-teal-700",
    shadowColor: "shadow-emerald-500/25",
  },
  {
    Icon: FaShieldAlt,
    title: "Secure by Design",
    description: "Each role sees only its own pages, and saved AI keys are encrypted.",
    iconBg: "from-sky-700 to-indigo-600",
    shadowColor: "shadow-sky-500/25",
  },
];

export const BENEFITS = [
  "AI grading for written answers",
  "Feedback that explains each grade",
  "Results by student and by question",
  "Exams in several languages",
];
