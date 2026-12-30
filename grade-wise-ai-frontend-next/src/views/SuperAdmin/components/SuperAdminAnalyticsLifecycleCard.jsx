import { FaClipboardList } from "react-icons/fa";
import { StatusBadge } from "@/components/ui/index.js";
import { AnalyticsCard, FigureTile, RatioBar } from "./SuperAdminAnalyticsParts.jsx";

export default function SuperAdminAnalyticsLifecycleCard({ assessments, executionRate }) {
  return (
    <AnalyticsCard
      icon={FaClipboardList}
      iconClassName="text-indigo-500 dark:text-indigo-400"
      title="Assessment Lifecycle"
      badge={<StatusBadge variant="info">{executionRate}% Live</StatusBadge>}
      description="Executed assessments have recorded student attempts; instructors can still edit or delete them, which also removes their attempts and results."
    >
      <div className="space-y-4">
        <RatioBar
          label="Executed (Active Exam Sessions)"
          done={assessments.executed}
          total={assessments.total}
          rate={executionRate}
          barClassName="bg-gradient-to-r from-indigo-500 to-emerald-500"
        />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <FigureTile
            value={assessments.executed}
            label="Executed Live"
            labelClassName="text-emerald-700 dark:text-emerald-400"
          />
          <FigureTile
            value={Math.max(0, assessments.total - assessments.executed)}
            label="Draft / Pending"
            labelClassName="text-muted-foreground"
          />
        </div>
      </div>
    </AnalyticsCard>
  );
}
