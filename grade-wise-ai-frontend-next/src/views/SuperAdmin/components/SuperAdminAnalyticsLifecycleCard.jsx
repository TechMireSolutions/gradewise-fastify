import { FaClipboardList } from "react-icons/fa";
import { StatusBadge } from "@/components/ui/index.js";
import { AnalyticsCard, FigureTile, RatioBar } from "./SuperAdminAnalyticsParts.jsx";

export default function SuperAdminAnalyticsLifecycleCard({ assessments, executionRate }) {
  return (
    <AnalyticsCard
      icon={FaClipboardList}
      iconClassName="text-indigo-500 dark:text-indigo-400"
      title="Assessments in Use"
      badge={<StatusBadge variant="info">{executionRate}% in use</StatusBadge>}
      description="An assessment is in use once a student starts it. Instructors can still edit or delete it, which also removes its attempts and results."
    >
      <div className="space-y-4">
        <RatioBar
          label="Started by at least one student"
          done={assessments.executed}
          total={assessments.total}
          rate={executionRate}
          barClassName="bg-gradient-to-r from-indigo-500 to-emerald-500"
        />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <FigureTile
            value={assessments.executed}
            label="In use"
            labelClassName="text-emerald-700 dark:text-emerald-400"
          />
          <FigureTile
            value={Math.max(0, assessments.total - assessments.executed)}
            label="Draft"
            labelClassName="text-muted-foreground"
          />
        </div>
      </div>
    </AnalyticsCard>
  );
}
