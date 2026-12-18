import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { card, focusRing, statusTone, shape } from "@/lib/ui.js";
import {
  FaCrown,
  FaShieldAlt,
  FaUserPlus,
  FaServer,
  FaPlus,
} from "react-icons/fa";
import { Button, StatusBadge } from "@/components/ui/index.js";

export default function SuperAdminDashboardHeader({
  user,
  healthStatus,
  onOpenCreateModal,
  onOpenSettingsModal,
}) {
  return (
    /* Executive Header Banner */
    <div className="mb-8">
      <div className={cn(card, "@container p-6 sm:p-8 lg:p-10 relative overflow-hidden shadow-2xl")}>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <span className={cn("p-1.5", statusTone.warning, shape.control)}>
                <FaCrown className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-semibold text-amber-700 dark:text-amber-400 uppercase tracking-wider">
                Super Administrator Authority
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold text-foreground tracking-tight text-balance">
              Executive Command Center
            </h1>

            <p className="text-sm sm:text-base text-secondary-foreground leading-relaxed mt-1 text-pretty">
              Welcome back, <span className="text-foreground font-semibold">{user?.name}</span>. Full platform authority over user governance, AI engine configuration, system diagnostics, and assessment analytics.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <StatusBadge
                variant={healthStatus === "ok" ? "success" : healthStatus === "checking" ? "info" : "danger"}
                size="md"
                label={
                  healthStatus === "ok"
                    ? "Infrastructure Operational"
                    : healthStatus === "checking"
                    ? "Probing Health..."
                    : "Subsystems Degraded"
                }
              />

              <span className="text-xs text-muted-foreground flex items-center gap-1.5 bg-input px-3 py-1.5 rounded-xl border border-border">
                <FaShieldAlt className="text-indigo-500 w-3 h-3" />
                AES-256 Vault Active
              </span>
            </div>
          </div>

          {/* Header Quick Action Popups */}
          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            <Button
              variant="primary"
              onClick={onOpenCreateModal}
              className="w-full justify-center gap-2"
            >
              <FaUserPlus className="w-3.5 h-3.5" />
              Add New User
            </Button>

            <Button
              variant="secondary"
              onClick={() => onOpenSettingsModal(null, 1)}
              className="w-full justify-center gap-2"
            >
              <FaPlus className="w-3.5 h-3.5" />
              Add New LLM
            </Button>

            <Link
              href="/super-admin/system"
              className={cn(
                "inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-input hover:bg-btn-secondary text-secondary-foreground hover:text-foreground border border-border transition active:scale-95 min-h-[44px]",
                focusRing
              )}
            >
              <FaServer className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
              System Health
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
