import { FaAward } from "react-icons/fa";
import { StatusBadge } from "@/components/ui/index.js";
import { AnalyticsCard, FigureTile, RatioBar } from "./SuperAdminAnalyticsParts.jsx";

export default function SuperAdminAnalyticsAttemptsCard({ attempts, completionRate }) {
  return (
    <AnalyticsCard
      icon={FaAward}
      iconClassName="text-emerald-500 dark:text-emerald-400"
      title="Exam Attempt Completion"
      badge={<StatusBadge variant="success">{completionRate}% Completed</StatusBadge>}
      description="Student test submissions, completion ratios, and overall scoring health across all institutional evaluations."
    >
      <div className="space-y-4">
        <RatioBar
          label="Submission Completion Ratio"
          done={attempts.completed}
          total={attempts.total}
          rate={completionRate}
          barClassName="bg-gradient-to-r from-emerald-500 to-teal-400"
        />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <FigureTile
            value={attempts.completed}
            label="Completed Attempts"
            labelClassName="text-emerald-700 dark:text-emerald-400"
          />
          <FigureTile
            value={`${attempts.averageScore}%`}
            label="Mean Score"
            labelClassName="text-indigo-700 dark:text-indigo-400"
          />
        </div>
      </div>
    </AnalyticsCard>
  );
}
