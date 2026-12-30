import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { FaClipboardList } from "react-icons/fa";

export default function SuperAdminAnalyticsLifecycleCard({
  assessments,
  executionRate,
}) {
  return (
    <div className={cn(card, "@container shadow-2xl p-5 sm:p-8")}>
      <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4 mb-4">
        <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
          <FaClipboardList className="text-indigo-500 dark:text-indigo-400" />
          Assessment Lifecycle
        </h2>
        <span className="px-2.5 py-1 rounded-xl text-xs font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20 whitespace-nowrap">
          {executionRate}% Live
        </span>
      </div>

      <p className="text-xs text-muted-foreground mb-6 leading-relaxed">
        Executed assessments have recorded student attempts; instructors can still edit or delete them, which also removes their attempts and results.
      </p>

      <div className="space-y-4">
        <div>
          <div className="flex justify-between text-xs font-medium text-secondary-foreground mb-1.5">
            <span>Executed (Active Exam Sessions)</span>
            <span className="font-bold text-foreground">{assessments.executed} / {assessments.total}</span>
          </div>
          <div className="w-full h-3 rounded-full bg-input border border-border overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-[width] duration-500"
              style={{ width: `${assessments.total > 0 && executionRate > 0 ? Math.min(100, Math.max(4, executionRate)) : 0}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="bg-input p-3.5 rounded-xl border border-border text-center">
            <span className="text-xl font-bold text-foreground block">{assessments.executed}</span>
            <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">Executed Live</span>
          </div>
          <div className="bg-input p-3.5 rounded-xl border border-border text-center">
            <span className="text-xl font-bold text-foreground block">
              {Math.max(0, assessments.total - assessments.executed)}
            </span>
            <span className="text-xs text-muted-foreground font-medium">Draft / Pending</span>
          </div>
        </div>
      </div>
    </div>
  );
}
