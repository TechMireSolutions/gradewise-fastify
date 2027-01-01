import Link from "next/link";
import { FaArrowRight, FaKey, FaServer, FaUniversity, FaUsers } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import HealthBadge from "./HealthBadge.jsx";

function HighlightCard({ href, icon: Icon, label, value, note, action }) {
  return (
    <Link
      href={href}
      className={cn(
        card,
        "group flex flex-col justify-between p-5 transition duration-200 hover:border-primary/40 hover:bg-surface-elevated",
        focusRing
      )}
    >
      <div>
        <div className="mb-2 flex items-center justify-between text-muted-foreground">
          <h2 className="text-xs font-medium">{label}</h2>
          <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
        </div>
        <div className="flex min-h-9 items-center text-3xl font-semibold text-foreground tabular-nums">{value}</div>
        <p className="mt-1 text-xs text-muted-foreground">{note}</p>
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-border/60 pt-3 text-xs font-medium text-primary">
        <span>{action}</span>
        <FaArrowRight className="w-3 h-3 rtl:rotate-180" aria-hidden="true" />
      </div>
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
    <section aria-label="Platform summary" className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <HighlightCard
        href="/admin/users"
        icon={FaUsers}
        label="Users"
        value={totalUsers ?? "—"}
        note={stoppedUsers > 0 ? `${stoppedUsers} stopped` : "Accounts in all roles"}
        action="Manage users"
      />
      <HighlightCard
        href="/admin/institutes"
        icon={FaUniversity}
        label="Institutes"
        value={instituteCount ?? "—"}
        note="Schools and centres"
        action="Manage institutes"
      />
      <HighlightCard
        href="/admin/api-config"
        icon={FaKey}
        label="AI providers"
        value={configuredKeyCount ?? "—"}
        note="Providers with at least one saved key"
        action="Manage AI keys"
      />
      <HighlightCard
        href="/admin/system"
        icon={FaServer}
        label="System health"
        value={<HealthBadge status={healthStatus} />}
        note="Database, Redis, background jobs and email"
        action="View system health"
      />
    </section>
  );
}
