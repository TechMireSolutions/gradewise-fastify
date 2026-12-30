import { cn } from "@/lib/cn.js";
import { tableHead, focusRing, statusTone, shape } from "@/lib/ui.js";
import {
  FaUsers,
  FaCheckCircle,
  FaClock,
  FaCrown,
  FaChalkboardTeacher,
  FaUserGraduate,
  FaSync,
  FaTrash,
  FaCalendarAlt,
  FaShieldAlt,
} from "react-icons/fa";
import { getRoleBadgeColor, getRoleAvatarBg, formatRole } from "../../utils/roleDisplay.js";
import { formatDate } from "../../utils/formatDate.js";
import EmptyState from "../ui/EmptyState.jsx";
import StatusBadge from "../ui/StatusBadge.jsx";
import { DashboardStatCard, DashboardStatGrid } from "@/components/dashboard/shared/index.js";

function RoleActions({
  userData,
  currentUserId,
  actionLoading,
  onRoleChange,
  onOpenRoleModal,
  onDelete,
  canDelete,
}) {
  const isSelf = userData.id === currentUserId;
  const loadingKey = `role-${userData.id}`;
  const isLoading = actionLoading === userData.id || actionLoading === loadingKey;

  if (isSelf) return null;

  if (onOpenRoleModal) {
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => onOpenRoleModal(userData)}
          disabled={isLoading}
          className={cn(
            "inline-flex items-center gap-1.5 px-3 py-2 bg-btn-secondary hover:bg-surface-elevated text-secondary-foreground hover:text-foreground border border-border rounded-xl font-medium text-xs transition duration-200 active:scale-95 cursor-pointer disabled:opacity-50 min-h-[44px]",
            focusRing
          )}
        >
          <FaShieldAlt className="text-xs text-indigo-500 dark:text-indigo-400" />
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
            <FaTrash className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {userData.role !== "admin" && (
        <button
          onClick={() => onRoleChange(userData.id, "admin", userData.name, userData.email)}
          disabled={isLoading}
          className={cn("inline-flex items-center gap-1.5 px-3 py-2.5 hover:bg-red-500/25 font-medium text-xs transition duration-200 active:scale-95 cursor-pointer disabled:opacity-50 min-h-[44px]", statusTone.danger, shape.button, focusRing)}
        >
          {isLoading ? <FaSync className="animate-spin" /> : <FaCrown className="text-xs" />}
          {isLoading ? "..." : "Admin"}
        </button>
      )}
      {userData.role !== "instructor" && (
        <button
          onClick={() => onRoleChange(userData.id, "instructor", userData.name, userData.email)}
          disabled={isLoading}
          className={cn("inline-flex items-center gap-1.5 px-3 py-2.5 hover:bg-indigo-500/25 font-medium text-xs transition duration-200 active:scale-95 cursor-pointer disabled:opacity-50 min-h-[44px]", statusTone.info, shape.button, focusRing)}
        >
          {isLoading ? <FaSync className="animate-spin" /> : <FaChalkboardTeacher className="text-xs" />}
          {isLoading ? "..." : "Instructor"}
        </button>
      )}
      {userData.role !== "student" && (
        <button
          onClick={() => onRoleChange(userData.id, "student", userData.name, userData.email)}
          disabled={isLoading}
          className={cn("inline-flex items-center gap-1.5 px-3 py-2.5 hover:bg-emerald-500/25 font-medium text-xs transition duration-200 active:scale-95 cursor-pointer disabled:opacity-50 min-h-[44px]", statusTone.success, shape.button, focusRing)}
        >
          {isLoading ? <FaSync className="animate-spin" /> : <FaUserGraduate className="text-xs" />}
          {isLoading ? "..." : "Student"}
        </button>
      )}
      {canDelete && onDelete && (
        <button
          onClick={() => onDelete(userData.id, userData.name)}
          aria-label={`Delete user ${userData.name}`}
          className={cn("p-2", "rounded-xl", "text-muted-foreground", "hover:text-red-700 dark:hover:text-red-400", "hover:bg-red-500/10", "border", "border-transparent", "hover:border-red-500/20", "transition", "duration-150", "cursor-pointer", "min-w-[44px]", "min-h-[44px]", "flex", "items-center", "justify-center", focusRing)}
        >
          <FaTrash className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

function EmptyUsersState() {
  return (
    <EmptyState
      icon={FaUsers}
      title="No users yet"
      description="No users have been registered on this platform."
    />
  );
}

export default function UserManagementTable({
  users,
  currentUserId,
  actionLoading,
  onRoleChange,
  onOpenRoleModal,
  onDelete,
  canDelete = false,
  compact = false,
}) {
  if (users.length === 0) {
    return <EmptyUsersState />;
  }

  if (compact) {
    return (
      <>
        <div
          className="hidden sm:block overflow-x-auto"
          tabIndex={0}
          role="region"
          aria-label="Recent users"
        >
          <table className="w-full text-start text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-input/40 text-muted-foreground uppercase tracking-wider text-xs">
                <th scope="col" className="py-3 px-4 text-start font-semibold">User</th>
                <th scope="col" className="py-3 px-4 text-start font-semibold">Role</th>
                <th scope="col" className="py-3 px-4 text-start font-semibold hidden md:table-cell">Joined</th>
                <th scope="col" className="py-3 px-4 text-end font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {users.map((userData) => (
                <tr
                  key={userData.id}
                  className="hover:bg-surface-elevated/50 transition-colors"
                  style={{ contentVisibility: "auto", containIntrinsicSize: "auto 60px" }}
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <span
                        className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs text-white shrink-0 bg-gradient-to-br",
                          getRoleAvatarBg(userData.role)
                        )}
                      >
                        {userData.name ? userData.name.charAt(0).toUpperCase() : "?"}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-foreground truncate">{userData.name}</p>
                        <p className="text-muted-foreground text-xs truncate">{userData.email}</p>
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <span
                      className={cn(
                        "inline-flex items-center px-2 py-0.5 rounded-xl text-xs font-semibold border",
                        getRoleBadgeColor(userData.role)
                      )}
                    >
                      {formatRole(userData.role)}
                    </span>
                  </td>

                  <td className="py-3 px-4 text-muted-foreground hidden md:table-cell">
                    {formatDate(userData.createdAt || userData.created_at)}
                  </td>

                  <td className="py-3 px-4 text-end">
                    <RoleActions
                      userData={userData}
                      currentUserId={currentUserId}
                      actionLoading={actionLoading}
                      onRoleChange={onRoleChange}
                      onOpenRoleModal={onOpenRoleModal}
                      onDelete={onDelete}
                      canDelete={canDelete}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards for compact mode */}
        <div className="sm:hidden divide-y divide-border/60">
          {users.map((userData) => (
            <div key={`compact-m-${userData.id}`} className="p-4 space-y-3">
              <div className="flex items-start gap-3">
                <span
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm text-white shrink-0 bg-gradient-to-br",
                    getRoleAvatarBg(userData.role)
                  )}
                >
                  {userData.name ? userData.name.charAt(0).toUpperCase() : "?"}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-sm text-foreground truncate">{userData.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{userData.email}</p>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center px-2 py-0.5 rounded-xl text-xs font-semibold border",
                        getRoleBadgeColor(userData.role)
                      )}
                    >
                      {formatRole(userData.role)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(userData.createdAt || userData.created_at)}
                    </span>
                  </div>
                </div>
              </div>
              <RoleActions
                userData={userData}
                currentUserId={currentUserId}
                actionLoading={actionLoading}
                onRoleChange={onRoleChange}
                onOpenRoleModal={onOpenRoleModal}
                onDelete={onDelete}
                canDelete={canDelete}
              />
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <div className="overflow-x-auto hidden lg:block" tabIndex={0} role="region" aria-label="Platform users">
        <table className="min-w-full">
          <thead>
            <tr className={tableHead}>
              <th scope="col" className="px-6 py-3.5 text-start text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">User</th>
              <th scope="col" className="px-6 py-3.5 text-start text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">Role</th>
              <th scope="col" className="px-6 py-3.5 text-start text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">Status</th>
              <th scope="col" className="px-6 py-3.5 text-start text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">Joined</th>
              <th scope="col" className="px-6 py-3.5 text-end text-xs font-semibold text-muted-foreground uppercase tracking-wider border-b border-border">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((userData) => (
              <tr
                key={userData.id}
                className="hover:bg-indigo-500/5 transition-colors duration-150"
                style={{ contentVisibility: "auto", containIntrinsicSize: "auto 64px" }}
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shadow-lg bg-gradient-to-br ${getRoleAvatarBg(userData.role)}`}>
                      {userData.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="text-sm font-semibold text-secondary-foreground">{userData.name}</div>
                      <div className="text-xs text-muted-foreground">{userData.email}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold", shape.badge, getRoleBadgeColor(userData.role))}>
                    {formatRole(userData.role)}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <StatusBadge variant={userData.verified ? "success" : "warning"}>
                    {userData.verified ? <FaCheckCircle /> : <FaClock />}
                    {userData.verified ? "Verified" : "Pending"}
                  </StatusBadge>
                </td>
                <td className="px-6 py-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <FaCalendarAlt className="text-muted-foreground" />
                    {formatDate(userData.createdAt || userData.created_at)}
                  </div>
                </td>
                <td className="px-6 py-4 text-end">
                  <RoleActions
                    userData={userData}
                    currentUserId={currentUserId}
                    actionLoading={actionLoading}
                    onRoleChange={onRoleChange}
                    onOpenRoleModal={onOpenRoleModal}
                    onDelete={onDelete}
                    canDelete={canDelete}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="lg:hidden divide-y divide-border">
        {users.map((userData) => (
          <div key={userData.id} className="p-4 sm:p-5 hover:bg-surface-elevated/40 transition-colors duration-150">
            <div className="flex items-start gap-3 mb-4">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center text-white font-bold shadow-lg flex-shrink-0 bg-gradient-to-br ${getRoleAvatarBg(userData.role)}`}>
                {userData.name.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                  <h3 className="font-semibold text-foreground text-sm truncate">{userData.name}</h3>
                  <StatusBadge variant={userData.verified ? "success" : "warning"} size="sm">
                    {userData.verified ? <FaCheckCircle /> : <FaClock />}
                    {userData.verified ? "Verified" : "Pending"}
                  </StatusBadge>
                </div>
                <p className="text-xs text-muted-foreground truncate mb-2">{userData.email}</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold", shape.badge, getRoleBadgeColor(userData.role))}>
                    {formatRole(userData.role)}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <FaCalendarAlt className="text-muted-foreground w-3 h-3" />
                    <span>Joined {formatDate(userData.createdAt || userData.created_at)}</span>
                  </div>
                </div>
              </div>
            </div>
            <RoleActions
              userData={userData}
              currentUserId={currentUserId}
              actionLoading={actionLoading}
              onRoleChange={onRoleChange}
              onOpenRoleModal={onOpenRoleModal}
              onDelete={onDelete}
              canDelete={canDelete}
            />
          </div>
        ))}
      </div>
    </>
  );
}

export function UserStatsGrid({ stats, totalUsers, activeRole = "", onSelectRole }) {
  const cards = [
    { value: totalUsers, label: "Total Users", icon: FaUsers, tone: "indigo", role: "" },
    ...(stats.super_admin !== undefined && stats.super_admin > 0
      ? [{ value: stats.super_admin, label: "Super Admins", icon: FaCrown, tone: "purple", role: "super_admin" }]
      : []),
    { value: stats.admin, label: "Admins", icon: FaCrown, tone: "rose", role: "admin" },
    { value: stats.instructor, label: "Instructors", icon: FaChalkboardTeacher, tone: "purple", role: "instructor" },
    { value: stats.student, label: "Students", icon: FaUserGraduate, tone: "emerald", role: "student" },
    { value: stats.verified, label: "Verified", icon: FaCheckCircle, tone: "sky" },
  ];

  return (
    <DashboardStatGrid columns={cards.length > 5 ? 6 : 5}>
      {cards.map(({ value, label, icon, tone, role }) => {
        const isClickable = Boolean(onSelectRole && role !== undefined);
        const isActive = isClickable && activeRole === role;

        const cardContent = (
          <DashboardStatCard
            label={label}
            value={value}
            icon={icon}
            tone={tone}
            className={cn(
              isClickable && "cursor-pointer hover:scale-[1.02] active:scale-[0.98] transition",
              isActive && "ring-2 ring-indigo-500 ring-offset-2 ring-offset-card shadow-lg"
            )}
          />
        );

        if (!isClickable) {
          return <div key={label}>{cardContent}</div>;
        }

        return (
          <button
            key={label}
            type="button"
            onClick={() => onSelectRole(role)}
            className={cn("text-start w-full rounded-xl cursor-pointer", focusRing)}
            aria-pressed={isActive}
            title={role === "" ? "Show all users" : `Filter by ${label}`}
          >
            {cardContent}
          </button>
        );
      })}
    </DashboardStatGrid>
  );
}

