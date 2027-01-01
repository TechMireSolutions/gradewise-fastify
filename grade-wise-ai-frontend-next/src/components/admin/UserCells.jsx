import { cn } from "@/lib/cn.js";
import { shape } from "@/lib/ui.js";
import { FaBan, FaCheckCircle, FaClock, FaLock, FaPlay, FaShieldAlt, FaUserSlash } from "react-icons/fa";
import { getRoleBadgeColor, formatRole } from "@/utils/roleDisplay.js";
import { formatDate } from "@/utils/formatDate.js";
import Button from "@/components/ui/Button.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";

/** The pieces of a user row, shared by the full and compact lists. */

/** `actions` is `rowActions` of `useUserManagement`. The server says who may change whom (`canManage`). */
export function UserActions({ userData, actions, className }) {
  const { currentUser, actionLoading, onChangeRole, onStop, onStart, onErase } = actions;
  if (!userData.canManage) {
    return (
      <span className="inline-flex min-h-11 items-center gap-1.5 text-xs text-muted-foreground">
        {userData.id === currentUser?.id ? (
          "Your account"
        ) : (
          <>
            <FaLock className="size-3" aria-hidden="true" />
            Protected
          </>
        )}
      </span>
    );
  }

  const isBusy = Boolean(actionLoading?.endsWith(`-${userData.id}`));
  const button = (label, Icon, onClick, variant = "secondary") => (
    <Button
      type="button"
      size="sm"
      variant={variant}
      onClick={() => onClick(userData)}
      disabled={isBusy}
      aria-label={`${label}: ${userData.name}`}
    >
      <Icon className="size-3" aria-hidden="true" />
      {label}
    </Button>
  );
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {button("Change role", FaShieldAlt, onChangeRole)}
      {userData.stoppedAt ? button("Start", FaPlay, onStart) : button("Stop", FaBan, onStop)}
      {userData.stoppedAt && onErase && button("Erase", FaUserSlash, onErase, "danger")}
    </div>
  );
}

export function UserAvatar({ userData, className }) {
  return (
    <span
      className={cn(
        "rounded-full flex items-center justify-center font-medium text-secondary-foreground shrink-0 border border-border bg-btn-secondary",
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
        "inline-flex items-center border text-xs font-medium",
        shape.badge,
        getRoleBadgeColor(role),
        className
      )}
    >
      {formatRole(role)}
    </span>
  );
}

export function AccountStatusBadge({ userData, size }) {
  if (userData.stoppedAt) {
    return (
      <StatusBadge variant="danger" size={size}>
        <FaBan aria-hidden="true" />
        Stopped
      </StatusBadge>
    );
  }
  return (
    <StatusBadge variant={userData.verified ? "success" : "warning"} size={size}>
      {userData.verified ? <FaCheckCircle aria-hidden="true" /> : <FaClock aria-hidden="true" />}
      {userData.verified ? "Active" : "Not verified"}
    </StatusBadge>
  );
}

export const joinedDate = (userData) => formatDate(userData.createdAt || userData.created_at);
