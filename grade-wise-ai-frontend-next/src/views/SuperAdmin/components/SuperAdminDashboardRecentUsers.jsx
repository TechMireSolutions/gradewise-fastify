import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import { FaUsers, FaArrowRight } from "react-icons/fa";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import ErrorState from "@/components/ui/ErrorState.jsx";
import UserManagementTable from "@/components/admin/UserManagementTable.jsx";

export default function SuperAdminDashboardRecentUsers({
  user,
  recentUsers,
  hasLoaded,
  loadError,
  onRetry,
  retrying,
  actionLoading,
  onOpenRoleModal,
  onDelete,
}) {
  return (
    <div className="mb-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <FaUsers className="w-4 h-4 text-indigo-500" />
            Newest Users
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            The newest accounts on the platform.
          </p>
        </div>

        <Link
          href="/super-admin/users"
          className={cn(
            "min-h-11 py-2 px-1 rounded-lg inline-flex items-center gap-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline self-start sm:self-auto",
            focusRing
          )}
        >
          View all users
          <FaArrowRight className="w-3 h-3" />
        </Link>
      </div>

      {loadError && (
        <ErrorState title="Could not load users" message={loadError} onRetry={onRetry} retrying={retrying} />
      )}
      {!hasLoaded && !loadError && <CardListSkeleton count={3} />}
      {hasLoaded && (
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
        </div>
      )}
    </div>
  );
}
