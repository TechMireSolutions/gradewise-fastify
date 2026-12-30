"use client";

import { page, pageInner } from "@/lib/ui.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useUserDirectory from "@/hooks/useUserDirectory.js";
import AdminHeader from "./components/AdminHeader.jsx";
import AdminStatsSection from "./components/AdminStatsSection.jsx";
import AdminUsersSection from "./components/AdminUsersSection.jsx";
import UserManagementModals from "@/components/admin/UserManagementModals.jsx";

export default function AdminDashboard() {
  const management = useUserDirectory();
  const {
    user,
    users,
    totalUsers,
    loading,
    actionLoading,
    stats,
    searchQuery,
    roleFilter,
    openCreateModal,
    openRoleModal,
    handleSearchChange,
    handleRoleFilterChange,
    handleRefresh,
    handleExportCsv,
  } = management;

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <AdminHeader
          user={user}
          totalUsers={totalUsers}
          onOpenCreateModal={openCreateModal}
        />

        <AdminStatsSection
          stats={stats}
          totalUsers={totalUsers}
          loading={loading && users.length === 0}
        />

        <AdminUsersSection
          users={users}
          currentUserId={user?.id}
          actionLoading={actionLoading}
          onRefresh={handleRefresh}
          onOpenCreateModal={openCreateModal}
          onOpenRoleModal={openRoleModal}
          onExportCsv={handleExportCsv}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          roleFilter={roleFilter}
          onRoleFilterChange={handleRoleFilterChange}
        />
      </MainLandmark>

      <UserManagementModals management={management} />
    </div>
  );
}
