import { cn } from "@/lib/cn.js";
import { Button, StatusBadge } from "@/components/ui/index.js";
import { FaSyncAlt, FaTerminal } from "react-icons/fa";

export default function SuperAdminSystemHeader({
  isHealthy,
  autoProbe,
  refreshing,
  onToggleAutoProbe,
  onRefresh,
  onOpenDiagnostics,
}) {
  return (
    <div className="mb-6 sm:mb-8">
      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-widest mb-1">
        Infrastructure & Diagnostics
      </p>
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight text-balance">
              System Health & Diagnostics
            </h1>
            <StatusBadge
              variant={isHealthy ? "success" : "danger"}
              size="md"
              label={isHealthy ? "Operational" : "Degraded"}
            />
          </div>
          <p className="text-sm text-muted-foreground mt-1 text-pretty">
            Live backend health probes, infrastructure service status, and environment diagnostics.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <Button
            variant={autoProbe ? "primary" : "secondary"}
            size="sm"
            onClick={onToggleAutoProbe}
            aria-pressed={autoProbe}
            className="gap-2 min-h-[44px]"
            title="Automatically refresh health status every 30 seconds"
          >
            <span
              className={cn(
                "w-2 h-2 rounded-full",
                autoProbe ? "bg-white animate-ping" : "bg-muted-foreground/40"
              )}
              aria-hidden="true"
            />
            {autoProbe ? "Auto-Probe ON (30s)" : "Auto-Probe"}
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={onRefresh}
            disabled={refreshing}
            className="gap-2 min-h-[44px]"
          >
            <FaSyncAlt className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
            {refreshing ? "Probing..." : "Refresh Status"}
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={onOpenDiagnostics}
            className="gap-2 min-h-[44px]"
          >
            <FaTerminal className="w-3.5 h-3.5" />
            Raw Diagnostics
          </Button>
        </div>
      </div>
    </div>
  );
}
