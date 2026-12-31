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
          onOpenCreateModal={openCreateModal}
        />

        <AdminStatsSection
          stats={stats}
          totalUsers={totalUsers}
          loading={loading && totalUsers === null}
        />

        <AdminUsersSection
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
