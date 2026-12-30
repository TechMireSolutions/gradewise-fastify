"use client";

import { page, pageInner } from "@/lib/ui.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import UserStatsGrid from "@/components/admin/UserStatsGrid.jsx";
import useUserDirectory from "@/hooks/useUserDirectory.js";
import SuperAdminUsersHeader from "./components/SuperAdminUsersHeader.jsx";
import SuperAdminUsersSection from "./components/SuperAdminUsersSection.jsx";
import UserManagementModals from "@/components/admin/UserManagementModals.jsx";

export default function SuperAdminUsers() {
  const management = useUserDirectory();
  const {
    user,
    users,
    totalUsers,
    loading,
    actionLoading,
    handleDeleteUser,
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
        <SuperAdminUsersHeader
          onExportCsv={handleExportCsv}
          exporting={management.exporting}
          onOpenCreateModal={openCreateModal}
        />

        <UserStatsGrid
          stats={stats}
          totalUsers={totalUsers}
          activeRole={roleFilter}
          onSelectRole={handleRoleFilterChange}
        />

        <SuperAdminUsersSection
          users={users}
          matchCount={management.matchCount}
          currentPage={management.currentPage}
          pageSize={management.pageSize}
          onPageChange={management.handlePageChange}
          loading={loading}
          hasLoaded={management.hasLoaded}
          loadError={management.loadError}
          exporting={management.exporting}
          onClearFilters={management.handleClearFilters}
          currentUserId={user?.id}
          actionLoading={actionLoading}
          onRefresh={handleRefresh}
          onOpenCreateModal={openCreateModal}
          onOpenRoleModal={openRoleModal}
          onDelete={handleDeleteUser}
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
