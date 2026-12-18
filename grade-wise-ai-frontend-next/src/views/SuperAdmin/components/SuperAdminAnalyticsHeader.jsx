import { FaChartBar, FaSync } from "react-icons/fa";
import { Button } from "@/components/ui/index.js";

export default function SuperAdminAnalyticsHeader({ refreshing, onRefresh }) {
  return (
    /* Header */
    <div className="mb-6 sm:mb-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">
          Institutional Insights
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight flex items-center gap-2.5 text-balance">
          <FaChartBar className="text-indigo-500 dark:text-indigo-400" />
          Platform Analytics
        </h1>
        <p className="text-sm text-muted-foreground mt-1 text-pretty">
          System-wide metrics across course assessments, exam attempts, and evaluation averages.
        </p>
      </div>

      <Button
        type="button"
        variant="secondary"
        onClick={onRefresh}
        disabled={refreshing}
        className="gap-2 self-start sm:self-auto"
      >
        <FaSync className={refreshing ? "animate-spin" : ""} />
        {refreshing ? "Refreshing..." : "Refresh Metrics"}
      </Button>
    </div>
  );
}
