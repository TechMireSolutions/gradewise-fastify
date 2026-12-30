import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { card, focusRing, statusTone, shape } from "@/lib/ui.js";
import {
  FaCogs,
  FaUsers,
  FaKey,
  FaChartBar,
  FaServer,
  FaArrowRight,
} from "react-icons/fa";

export default function SuperAdminDashboardPortals({
  totalUsers,
  configuredKeyCount,
  assessments,
  healthStatus,
}) {
  return (
    /* Dedicated Workspace Launchers */
    <div className="mb-8">
      <h2 className="text-base font-semibold text-foreground mb-3 flex items-center gap-2">
        <FaCogs className="w-4 h-4 text-indigo-500" />
        Dedicated Administrative Portals
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Workspace 1 */}
        <div className={cn(card, "p-6 flex flex-col justify-between")}>
          <div className="flex items-start gap-4">
            <span className="p-3 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-600 text-white shadow-lg shrink-0">
              <FaUsers className="w-6 h-6" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-foreground">
                  User Directory & Role Governance
                </h3>
                <span className={cn("px-2 py-0.5 text-xs font-semibold", statusTone.success, shape.pill)}>
                  RBAC Active
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Search and filter users across Super Admin, Admin, Instructor, and Student tiers. Invite new accounts and change user roles via modal dialogs.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground font-mono">
              {totalUsers} registered users
            </span>
            <Link
              href="/super-admin/users"
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-primary text-primary-foreground hover:opacity-90 transition",
                focusRing
              )}
            >
              Open Users Page
              <FaArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Workspace 2 */}
        <div className={cn(card, "p-6 flex flex-col justify-between")}>
          <div className="flex items-start gap-4">
            <span className="p-3 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-lg shrink-0">
              <FaKey className="w-6 h-6" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-foreground">
                  AI Engine & Key Management Vault
                </h3>
                <span className="px-2 py-0.5 rounded-xl text-xs font-semibold bg-violet-500/15 text-violet-700 dark:text-violet-400 border border-violet-500/20 whitespace-nowrap">
                  AES-256 Vault
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Manage multi-provider API keys for Gemini, OpenAI, Claude, Groq, Mistral, and DeepSeek. Configure model tiers for PDF parsing, text generation, and grading.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground font-mono">
              {configuredKeyCount} active providers
            </span>
            <Link
              href="/super-admin/api-config"
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-btn-secondary hover:bg-surface-elevated text-secondary-foreground hover:text-foreground border border-border transition",
                focusRing
              )}
            >
              Open AI Vault
              <FaArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Workspace 3 */}
        <div className={cn(card, "p-6 flex flex-col justify-between")}>
          <div className="flex items-start gap-4">
            <span className="p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg shrink-0">
              <FaChartBar className="w-6 h-6" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-foreground">
                  Platform & Assessment Analytics
                </h3>
                <span className={cn("px-2 py-0.5 text-xs font-semibold", statusTone.info, shape.pill)}>
                  Telemetry Live
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                System-wide assessment completion metrics, student attempt score averages, role distributions, and verification audits.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground font-mono">
              {assessments.total} assessments tracked
            </span>
            <Link
              href="/super-admin/analytics"
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-btn-secondary hover:bg-surface-elevated text-secondary-foreground hover:text-foreground border border-border transition",
                focusRing
              )}
            >
              View Analytics
              <FaArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* Workspace 4 */}
        <div className={cn(card, "p-6 flex flex-col justify-between")}>
          <div className="flex items-start gap-4">
            <span className="p-3 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shrink-0">
              <FaServer className="w-6 h-6" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-base font-bold text-foreground">
                  Infrastructure & System Diagnostics
                </h3>
                <span
                  className={cn(
                    "px-2 py-0.5 text-xs font-semibold",
                    shape.pill,
                    healthStatus === "ok" ? statusTone.success : statusTone.warning
                  )}
                >
                  {healthStatus === "ok" ? "All Probes Passing" : "Subsystems Degraded"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                Inspect PostgreSQL database ping, Redis caching state, BullMQ background worker queue, and export raw diagnostic JSON dumps.
              </p>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground font-mono">
              Status: {healthStatus === "ok" ? "All Operational" : "Degraded"}
            </span>
            <Link
              href="/super-admin/system"
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-btn-secondary hover:bg-surface-elevated text-secondary-foreground hover:text-foreground border border-border transition",
                focusRing
              )}
            >
              Run Diagnostics
              <FaArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
