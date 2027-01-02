import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { focusRingInset } from "@/lib/ui.js";
import { DashboardStatGrid } from "@/components/dashboard/shared/index.js";
import HealthBadge from "./HealthBadge.jsx";

/** One figure, which leads to the page about it. */
function Highlight({ href, label, value, note }) {
  return (
    <Link href={href} className={cn("group p-3 transition-colors duration-150 hover:bg-btn-secondary sm:px-5 sm:py-4", focusRingInset)}>
      <h2 className="text-xs text-muted-foreground group-hover:text-primary group-hover:underline underline-offset-2 sm:text-sm">{label}</h2>
      <div className="mt-1 flex min-h-8 items-center text-xl font-medium text-foreground tabular-nums sm:text-2xl">{value}</div>
      <p className="mt-0.5 text-xs text-muted-foreground text-pretty">{note}</p>
    </Link>
  );
}

/** Figures that have not loaded show as a dash, never as zero. */
export default function AdminDashboardHighlights({
  totalUsers,
  stoppedUsers,
  instituteCount,
  configuredKeyCount,
  healthStatus,
}) {
  return (
    <section aria-label="Platform summary">
      <DashboardStatGrid columns={4}>
        <Highlight
          href="/admin/users"
          label="Users"
          value={totalUsers ?? "—"}
          note={stoppedUsers > 0 ? `${stoppedUsers} stopped` : "Accounts in all roles"}
        />
        <Highlight
          href="/admin/institutes"
          label="Institutes"
          value={instituteCount ?? "—"}
          note="Schools and centres"
        />
        <Highlight
          href="/admin/api-config"
          label="AI providers"
          value={configuredKeyCount ?? "—"}
          note="Providers with at least one saved key"
        />
        <Highlight
          href="/admin/system"
          label="System health"
          value={<HealthBadge status={healthStatus} />}
          note="Database, Redis, background jobs and email"
        />
      </DashboardStatGrid>
    </section>
  );
}
