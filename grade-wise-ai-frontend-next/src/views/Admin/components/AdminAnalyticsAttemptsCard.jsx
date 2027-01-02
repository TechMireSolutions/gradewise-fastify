import { FaAward } from "react-icons/fa";
import { StatusBadge } from "@/components/ui/index.js";
import { formatAverage } from "@/utils/analytics.js";
import { AnalyticsCard, FigureTile, RatioBar } from "./AdminAnalyticsParts.jsx";

export default function AdminAnalyticsAttemptsCard({ attempts, completionRate }) {
  return (
    <AnalyticsCard
      icon={FaAward}
      iconClassName="text-emerald-500 dark:text-emerald-400"
      title="Exam Attempts"
      badge={<StatusBadge variant="success">{completionRate}% Completed</StatusBadge>}
      description="How many started exams were finished, and the average score."
    >
      <div className="space-y-4">
        <RatioBar
          label="Finished"
          done={attempts.completed}
          total={attempts.total}
          rate={completionRate}
          barClassName="bg-primary"
        />
        <div className="grid grid-cols-2 gap-3 pt-2">
          <FigureTile
            value={attempts.completed}
            label="Completed Attempts"
            labelClassName="text-emerald-700 dark:text-emerald-400"
          />
          <FigureTile
            value={formatAverage(attempts.averageScore)}
            label="Average Score"
            labelClassName="text-primary"
          />
        </div>
      </div>
    </AnalyticsCard>
  );
}
