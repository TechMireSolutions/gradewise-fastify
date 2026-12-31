import { tableHead, tableHeadCell, tableHeadCellEnd } from "@/lib/ui.js";
import { FaCalendarAlt, FaUsers } from "react-icons/fa";
import EmptyState from "@/components/ui/EmptyState.jsx";
import CompactUserList from "./CompactUserList.jsx";
import { RoleBadge, UserActions, UserAvatar, VerifiedBadge, joinedDate } from "./UserCells.jsx";
import { getSignInName } from "@/utils/signInName.js";

export default function UserManagementTable({
  users,
  currentUserId,
  actionLoading,
  onOpenRoleModal,
  onDelete,
  canDelete = false,
  compact = false,
}) {
  if (users.length === 0) {
    return (
      <EmptyState
        icon={FaUsers}
        title="No users yet"
        description="No users have been registered on this platform."
      />
    );
  }

  const renderActions = (userData) => (
    <UserActions
      userData={userData}
      currentUserId={currentUserId}
      actionLoading={actionLoading}
      onOpenRoleModal={onOpenRoleModal}
      onDelete={onDelete}
      canDelete={canDelete}
    />
  );

  if (compact) return <CompactUserList users={users} renderActions={renderActions} />;

  return (
    <>
      <div className="overflow-x-auto hidden lg:block" tabIndex={0} role="region" aria-label="Platform users">
        <table className="min-w-full">
          <thead>
            <tr className={tableHead}>
              <th scope="col" className={tableHeadCell}>User</th>
              <th scope="col" className={tableHeadCell}>Role</th>
              <th scope="col" className={tableHeadCell}>Status</th>
              <th scope="col" className={tableHeadCell}>Joined</th>
              <th scope="col" className={tableHeadCellEnd}>Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.map((userData) => (
              <tr
                key={userData.id}
                className="hover:bg-primary/5 transition-colors duration-150"
                style={{ contentVisibility: "auto", containIntrinsicSize: "auto 64px" }}
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <UserAvatar userData={userData} className="w-10 h-10" />
                    <div>
                      <div className="text-sm font-semibold text-secondary-foreground">{userData.name}</div>
                      <div className="text-xs text-muted-foreground">{getSignInName(userData)}</div>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <RoleBadge role={userData.role} className="px-2.5 py-1" />
                </td>
                <td className="px-6 py-4">
                  <VerifiedBadge verified={userData.verified} />
                </td>
                <td className="px-6 py-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <FaCalendarAlt className="text-muted-foreground" />
                    {joinedDate(userData)}
                  </div>
                </td>
                <td className="px-6 py-4 text-end">
                  {renderActions(userData)}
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
              <UserAvatar userData={userData} className="w-12 h-12" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 flex-wrap mb-1">
                  <h3 className="font-semibold text-foreground text-sm truncate">{userData.name}</h3>
                  <VerifiedBadge verified={userData.verified} size="sm" />
                </div>
                <p className="text-xs text-muted-foreground truncate mb-2">{getSignInName(userData)}</p>
                <div className="flex items-center gap-2 flex-wrap">
                  <RoleBadge role={userData.role} className="px-2.5 py-0.5" />
                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <FaCalendarAlt className="text-muted-foreground w-3 h-3" />
                    <span>Joined {joinedDate(userData)}</span>
                  </div>
                </div>
              </div>
            </div>
            {renderActions(userData)}
          </div>
        ))}
      </div>
    </>
  );
}
