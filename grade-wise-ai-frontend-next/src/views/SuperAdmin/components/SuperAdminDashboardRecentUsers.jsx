import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import { FaUsers, FaArrowRight } from "react-icons/fa";
import UserManagementTable from "@/components/admin/UserManagementTable.jsx";

export default function SuperAdminDashboardRecentUsers({
  user,
  recentUsers,
  totalUsers,
  actionLoading,
  onOpenRoleModal,
  onDelete,
}) {
  return (
    /* Recent Users Preview Section */
    <div className="mb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <FaUsers className="w-4 h-4 text-indigo-500" />
            Recent User Accounts
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Quick preview of latest registered accounts. Navigate to Users page for complete directory and search.
          </p>
        </div>

        <Link
          href="/super-admin/users"
          className={cn(
            "min-h-11 py-2 px-1 rounded-lg inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline self-start sm:self-auto",
            focusRing
          )}
        >
          View Full User Directory ({totalUsers})
          <FaArrowRight className="w-3 h-3" />
        </Link>
      </div>

      <div className={cn(card, "@container p-0 overflow-hidden")}>
        <UserManagementTable
          users={recentUsers}
          compact
          currentUserId={user?.id}
          actionLoading={actionLoading}
          onOpenRoleModal={onOpenRoleModal}
          onDelete={onDelete}
          canDelete
        />

        <div className="p-3 bg-input/20 border-t border-border flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-muted-foreground">
            Showing {recentUsers.length} of {totalUsers} total users
          </span>
          <Link
            href="/super-admin/users"
            className={cn(
              "inline-flex min-h-11 items-center px-2 rounded-lg text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline",
              focusRing
            )}
          >
            Go to Users &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
