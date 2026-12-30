import { cn } from "@/lib/cn.js";
import { focusRing, shape } from "@/lib/ui.js";
import { FaCheckCircle, FaClock, FaShieldAlt, FaTrash } from "react-icons/fa";
import { getRoleBadgeColor, getRoleAvatarBg, formatRole } from "@/utils/roleDisplay.js";
import { formatDate } from "@/utils/formatDate.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";

/** The pieces of a user row, shared by the full and compact lists. */

export function UserActions({ userData, currentUserId, actionLoading, onOpenRoleModal, onDelete, canDelete }) {
  if (userData.id === currentUserId) return null;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onOpenRoleModal(userData)}
        disabled={actionLoading === `role-${userData.id}`}
        className={cn(
          "inline-flex items-center gap-1.5 px-3 py-2 bg-btn-secondary hover:bg-surface-elevated text-secondary-foreground hover:text-foreground border border-border rounded-xl font-medium text-xs transition duration-200 active:scale-95 cursor-pointer disabled:opacity-50 min-h-[44px]",
          focusRing
        )}
      >
        <FaShieldAlt className="text-xs text-indigo-500 dark:text-indigo-400" aria-hidden="true" />
        Change Role
      </button>

      {canDelete && onDelete && (
        <button
          type="button"
          onClick={() => onDelete(userData.id, userData.name)}
          aria-label={`Delete user ${userData.name}`}
          className={cn(
            "p-2 rounded-xl text-muted-foreground hover:text-red-700 dark:hover:text-red-400 hover:bg-red-500/10 border border-transparent hover:border-red-500/20 transition duration-150 cursor-pointer min-w-[44px] min-h-[44px] flex items-center justify-center",
            focusRing
          )}
        >
          <FaTrash className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function UserAvatar({ userData, className }) {
  return (
    <span
      className={cn(
        "rounded-full flex items-center justify-center font-bold text-white shrink-0 bg-gradient-to-br",
        getRoleAvatarBg(userData.role),
        className
      )}
    >
      {userData.name ? userData.name.charAt(0).toUpperCase() : "?"}
    </span>
  );
}

export function RoleBadge({ role, className }) {
  return (
    <span
      className={cn(
        "inline-flex items-center text-xs font-semibold",
        shape.badge,
        getRoleBadgeColor(role),
        className
      )}
    >
      {formatRole(role)}
    </span>
  );
}

export function VerifiedBadge({ verified, size }) {
  return (
    <StatusBadge variant={verified ? "success" : "warning"} size={size}>
      {verified ? <FaCheckCircle aria-hidden="true" /> : <FaClock aria-hidden="true" />}
      {verified ? "Verified" : "Pending"}
    </StatusBadge>
  );
}

export const joinedDate = (userData) => formatDate(userData.createdAt || userData.created_at);
