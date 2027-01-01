import { FaUsers } from "react-icons/fa";
import UserManagementTable from "@/components/admin/UserManagementTable.jsx";
import { CardListSkeleton } from "@/components/dashboard/shared/index.js";
import ErrorState from "@/components/ui/ErrorState.jsx";
import DashboardPanel from "./DashboardPanel.jsx";

export default function AdminDashboardRecentUsers({ management }) {
  const { users, hasLoaded, loadError, loading, fetchUsers, rowActions } = management;
  return (
    <DashboardPanel title="Newest users" icon={FaUsers} href="/admin/users" linkText="All users">
      {loadError ? (
        <ErrorState
          title="Could not load users"
          message={loadError}
          onRetry={() => fetchUsers()}
          retrying={loading}
          className="border-0 shadow-none"
        />
      ) : hasLoaded ? (
        <UserManagementTable users={users} compact actions={rowActions} />
      ) : (
        <CardListSkeleton count={3} className="p-6" />
      )}
    </DashboardPanel>
  );
}
