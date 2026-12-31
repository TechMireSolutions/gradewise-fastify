import { FaServer, FaSyncAlt, FaTerminal } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import PageHeader from "@/components/layout/PageHeader.jsx";
import { Button } from "@/components/ui/index.js";
import HealthBadge from "./HealthBadge.jsx";

export default function SuperAdminSystemHeader({
  healthStatus,
  autoRefresh,
  refreshing,
  onToggleAutoRefresh,
  onRefresh,
  onOpenDiagnostics,
}) {
  return (
    <PageHeader
      eyebrow="Super Admin"
      title="System Health"
      description="Whether the database, Redis, background jobs and key encryption are working."
      icon={FaServer}
      badge={<HealthBadge status={healthStatus} />}
    >
      <Button
        variant="secondary"
        size="sm"
        onClick={onToggleAutoRefresh}
        aria-pressed={autoRefresh}
        title="Check again every 30 seconds"
      >
        <span
          className={cn("w-2 h-2 rounded-full", autoRefresh ? "bg-emerald-500" : "bg-muted-foreground/40")}
          aria-hidden="true"
        />
        {autoRefresh ? "Auto-refresh on (30s)" : "Auto-refresh off"}
      </Button>
      <Button variant="secondary" size="sm" onClick={onRefresh} disabled={refreshing}>
        <FaSyncAlt className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} aria-hidden="true" />
        {refreshing ? "Checking..." : "Check now"}
      </Button>
      <Button variant="primary" size="sm" onClick={onOpenDiagnostics}>
        <FaTerminal className="w-3.5 h-3.5" aria-hidden="true" />
        Raw report
      </Button>
    </PageHeader>
  );
}
