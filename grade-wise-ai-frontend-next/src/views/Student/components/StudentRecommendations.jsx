import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";

/** Assessments the student scored low on. Hidden when there are none. */
export default function StudentRecommendations({ items = [] }) {
  if (items.length === 0) return null;

  return (
    <DashboardSectionCard
      title="What to study next"
      subtitle="Assessments where your latest score was below 60%, lowest first"
      bodyClassName=""
    >
      <ul className="divide-y divide-border">
        {items.map((item) => (
          <li
            key={item.assessmentId}
            className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6"
          >
            <span className="min-w-0 break-words text-sm font-medium text-foreground" dir="auto">
              {item.title}
            </span>
            <StatusBadge variant="warning">{item.percentage}%</StatusBadge>
          </li>
        ))}
      </ul>
    </DashboardSectionCard>
  );
}
