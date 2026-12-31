import { FaLightbulb } from "react-icons/fa";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";

/** Assessments the student scored low on. Hidden when there are none. */
export default function StudentRecommendations({ items = [] }) {
  if (items.length === 0) return null;

  return (
    <DashboardSectionCard
      title="What to study next"
      subtitle="Assessments where your latest score was below 60%, lowest first"
      icon={FaLightbulb}
      className="max-w-5xl mx-auto mt-8"
    >
      <ul className="space-y-3">
        {items.map((item) => (
          <li
            key={item.assessmentTitle}
            className="flex items-center justify-between gap-3 rounded-lg border border-border bg-input p-4"
          >
            <span className="min-w-0 break-words text-sm font-medium text-foreground" dir="auto">
              {item.assessmentTitle}
            </span>
            <StatusBadge variant="warning">{item.scorePercentage}%</StatusBadge>
          </li>
        ))}
      </ul>
    </DashboardSectionCard>
  );
}
