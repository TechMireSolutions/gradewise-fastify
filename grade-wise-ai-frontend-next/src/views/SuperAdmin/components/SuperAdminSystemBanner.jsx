import { cn } from "@/lib/cn.js";
import { statusTone } from "@/lib/ui.js";
import { FaCheckCircle, FaExclamationTriangle } from "react-icons/fa";

export default function SuperAdminSystemBanner({ isHealthy, healthData }) {
  return (
    <div
      className={cn(
        "p-5 rounded-2xl border mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4",
        isHealthy ? statusTone.success : statusTone.danger
      )}
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <span
          className={cn(
            "p-3 rounded-xl flex items-center justify-center shrink-0",
            isHealthy
              ? "bg-emerald-500/20 text-emerald-700 dark:text-emerald-400"
              : "bg-red-500/20 text-red-700 dark:text-red-400"
          )}
        >
          {isHealthy ? (
            <FaCheckCircle className="w-5 h-5" />
          ) : (
            <FaExclamationTriangle className="w-5 h-5" />
          )}
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-bold text-foreground">
            {isHealthy
              ? "All Core Subsystems Operational"
              : "Degraded System State Detected"}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Last probe executed at{" "}
            <span className="font-mono text-foreground">
              {healthData?.timestamp ? new Date(healthData.timestamp).toLocaleTimeString() : "N/A"}
            </span>{" "}
            (Probe Version: v{healthData?.version || "2.1.0"})
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
        <span className="text-xs px-2.5 py-1 rounded-xl bg-input border border-border text-foreground font-mono">
          Fastify 5 + Node 24 ESM
        </span>
      </div>
    </div>
  );
}
