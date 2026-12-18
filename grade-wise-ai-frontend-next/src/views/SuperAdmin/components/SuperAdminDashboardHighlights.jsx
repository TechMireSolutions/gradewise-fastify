import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import {
  FaUsers,
  FaKey,
  FaChartBar,
  FaServer,
  FaArrowRight,
  FaCheckCircle,
  FaExclamationTriangle,
} from "react-icons/fa";

export default function SuperAdminDashboardHighlights({
  totalUsers,
  configuredKeyCount,
  assessments,
  attempts,
  healthStatus,
}) {
  return (
    /* Executive KPI Summary Highlights (Links to Sub-pages) */
    <div className="mb-8">
      <div className="flex items-center justify-between gap-4 mb-3">
        <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
          Platform Health & Metric Highlights
        </h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Users */}
        <Link
          href="/super-admin/users"
          className={cn(
            card,
            "@container p-5 hover:border-indigo-500/40 hover:bg-surface-elevated transition duration-200 group flex flex-col justify-between",
            focusRing
          )}
        >
          <div>
            <div className="flex items-center justify-between text-muted-foreground mb-2">
              <span className="text-xs font-medium">Total Registered Users</span>
              <FaUsers className="w-4 h-4 text-indigo-500 group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-3xl font-extrabold text-foreground">
              {totalUsers}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Global accounts across all 4 roles
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs font-medium text-indigo-600 dark:text-indigo-400">
            <span>Manage Users & RBAC</span>
            <FaArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Metric 2: AI Config */}
        <Link
          href="/super-admin/api-config"
          className={cn(
            card,
            "@container p-5 hover:border-violet-500/40 hover:bg-surface-elevated transition duration-200 group flex flex-col justify-between",
            focusRing
          )}
        >
          <div>
            <div className="flex items-center justify-between text-muted-foreground mb-2">
              <span className="text-xs font-medium">Configured AI Providers</span>
              <FaKey className="w-4 h-4 text-violet-500 group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-3xl font-extrabold text-foreground">
              {configuredKeyCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Active keys for PDF, Text & Grading AI engines
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs font-medium text-violet-600 dark:text-violet-400">
            <span>Open Key Vault</span>
            <FaArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Metric 3: Assessment Analytics */}
        <Link
          href="/super-admin/analytics"
          className={cn(
            card,
            "@container p-5 hover:border-emerald-500/40 hover:bg-surface-elevated transition duration-200 group flex flex-col justify-between",
            focusRing
          )}
        >
          <div>
            <div className="flex items-center justify-between text-muted-foreground mb-2">
              <span className="text-xs font-medium">Total Assessments</span>
              <FaChartBar className="w-4 h-4 text-emerald-500 group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-3xl font-extrabold text-foreground">
              {assessments.total}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {attempts.total} attempts submitted ({attempts.completed} completed)
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs font-medium text-emerald-600 dark:text-emerald-400">
            <span>View Full Telemetry</span>
            <FaArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>

        {/* Metric 4: System Health */}
        <Link
          href="/super-admin/system"
          className={cn(
            card,
            "@container p-5 hover:border-amber-500/40 hover:bg-surface-elevated transition duration-200 group flex flex-col justify-between",
            focusRing
          )}
        >
          <div>
            <div className="flex items-center justify-between text-muted-foreground mb-2">
              <span className="text-xs font-medium">Infrastructure State</span>
              <FaServer className="w-4 h-4 text-amber-500 group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-2xl font-extrabold text-foreground flex items-center gap-2">
              {healthStatus === "ok" ? (
                <>
                  <FaCheckCircle className="w-5 h-5 text-emerald-500" />
                  Healthy
                </>
              ) : (
                <>
                  <FaExclamationTriangle className="w-5 h-5 text-amber-500" />
                  Degraded
                </>
              )}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              PostgreSQL, Redis & BullMQ Workers
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-border/60 flex items-center justify-between text-xs font-medium text-amber-600 dark:text-amber-400">
            <span>Diagnostics & Probes</span>
            <FaArrowRight className="w-3 h-3 group-hover:translate-x-1 transition-transform" />
          </div>
        </Link>
      </div>
    </div>
  );
}
