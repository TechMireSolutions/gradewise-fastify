import { AccountStatusBadge, RoleBadge, UserAvatar, joinedDate } from "./UserCells.jsx";
import { getSignInName } from "@/utils/signInName.js";

/** A short user list for dashboards: a table, or cards on phones. */
export default function CompactUserList({ users, renderActions }) {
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
            <tr className="border-b border-border bg-input/40 text-muted-foreground text-xs">
              <th scope="col" className="px-4 py-3 sm:px-6 text-start font-semibold">User</th>
              <th scope="col" className="px-4 py-3 sm:px-6 text-start font-semibold">Role</th>
              <th scope="col" className="px-4 py-3 sm:px-6 text-start font-semibold hidden md:table-cell">Joined</th>
              <th scope="col" className="px-4 py-3 sm:px-6 text-end font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {users.map((userData) => (
              <tr
                key={userData.id}
                className="hover:bg-surface-elevated/50 transition-colors"
                style={{ contentVisibility: "auto", containIntrinsicSize: "auto 60px" }}
              >
                <td className="px-4 py-3 sm:px-6">
                  <div className="flex items-center gap-3">
                    <UserAvatar userData={userData} className="w-8 h-8 text-xs" />
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground truncate">{userData.name}</p>
                      <p className="text-muted-foreground text-xs truncate">{getSignInName(userData)}</p>
                    </div>
                  </div>
                </td>

                <td className="px-4 py-3 sm:px-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <RoleBadge role={userData.role} className="px-2 py-0.5 border" />
                    {userData.stoppedAt && <AccountStatusBadge userData={userData} size="sm" />}
                  </div>
                </td>

                <td className="px-4 py-3 sm:px-6 text-muted-foreground hidden md:table-cell">
                  {joinedDate(userData)}
                </td>

                <td className="px-4 py-3 sm:px-6 text-end">
                  {renderActions(userData, "justify-end")}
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
              <UserAvatar userData={userData} className="w-10 h-10 text-sm" />
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-sm text-foreground truncate">{userData.name}</p>
                <p className="text-xs text-muted-foreground truncate">{getSignInName(userData)}</p>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <RoleBadge role={userData.role} className="px-2 py-0.5 border" />
                  {userData.stoppedAt && <AccountStatusBadge userData={userData} size="sm" />}
                  <span className="text-xs text-muted-foreground">
                    {joinedDate(userData)}
                  </span>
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
