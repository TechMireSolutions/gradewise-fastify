import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { FaAward } from "react-icons/fa";
import { StatusBadge } from "@/components/ui/index.js";

export default function SuperAdminAnalyticsAttemptsCard({
  attempts,
  completionRate,
}) {
  return (
    <div className={cn(card, "@container shadow-2xl p-5 sm:p-8")}>
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 mb-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <FaAward className="text-emerald-500 dark:text-emerald-400" />
          Exam Attempt Completion
        </h2>
        <StatusBadge variant="success">
          {completionRate}% Completed
        </StatusBadge>
      </div>

      <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
        Student test submissions, completion ratios, and overall scoring health across all institutional evaluations.
      </p>

      <div className="space-y-4">
        <div>
          <div className="flex justify-between text-xs font-medium text-secondary-foreground mb-1.5">
            <span>Submission Completion Ratio</span>
            <span className="font-bold text-foreground">{attempts.completed} / {attempts.total}</span>
          </div>
          <div className="w-full h-3 rounded-full bg-input border border-border overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-[width] duration-500"
              style={{ width: `${attempts.total > 0 && completionRate > 0 ? Math.min(100, Math.max(4, completionRate)) : 0}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="bg-input p-3.5 rounded-xl border border-border text-center">
            <span className="text-xl font-bold text-foreground block">{attempts.completed}</span>
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">Completed Attempts</span>
          </div>
          <div className="bg-input p-3.5 rounded-xl border border-border text-center">
            <span className="text-xl font-bold text-foreground block">{attempts.averageScore}%</span>
            <span className="text-xs text-indigo-700 dark:text-indigo-400 font-medium">Mean Score</span>
          </div>
        </div>
      </div>
    </div>
  );
}
