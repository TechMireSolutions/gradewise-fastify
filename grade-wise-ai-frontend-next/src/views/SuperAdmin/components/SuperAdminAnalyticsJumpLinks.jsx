import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import { FaUsers, FaCrown, FaArrowRight } from "react-icons/fa";

export default function SuperAdminAnalyticsJumpLinks() {
  return (
    /* Quick Portal Jump Banners */
    <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
      <Link
        href="/super-admin/users"
        className={cn(
          card,
          "p-5 flex items-center justify-between hover:border-indigo-500/40 hover:bg-surface-elevated transition group",
          focusRing
        )}
      >
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20">
            <FaUsers className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-foreground">User Directory</h3>
            <p className="text-xs text-muted-foreground">Manage accounts, invites & role privileges</p>
          </div>
        </div>
        <FaArrowRight className="w-4 h-4 text-indigo-500 group-hover:translate-x-1 transition-transform" />
      </Link>

      <Link
        href="/super-admin/api-config"
        className={cn(
          card,
          "p-5 flex items-center justify-between hover:border-violet-500/40 hover:bg-surface-elevated transition group",
          focusRing
        )}
      >
        <div className="flex items-center gap-3">
          <span className="p-2.5 rounded-xl bg-violet-500/15 text-violet-700 dark:text-violet-400 border border-violet-500/20">
            <FaCrown className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-sm font-bold text-foreground">AI Key Vault</h3>
            <p className="text-xs text-muted-foreground">Inspect multi-provider LLM rotation pools</p>
          </div>
        </div>
        <FaArrowRight className="w-4 h-4 text-violet-500 group-hover:translate-x-1 transition-transform" />
      </Link>
    </div>
  );
}
