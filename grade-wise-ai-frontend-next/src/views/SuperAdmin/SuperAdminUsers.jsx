"use client";

import { page, pageInner } from "@/lib/ui.js";
import PageLoader from "@/components/ui/PageLoader.jsx";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import { UserStatsGrid } from "@/components/admin/UserManagementTable.jsx";
import useUserDirectory from "@/hooks/useUserDirectory.js";
import SuperAdminUsersHeader from "./components/SuperAdminUsersHeader.jsx";
import SuperAdminUsersSection from "./components/SuperAdminUsersSection.jsx";
import SuperAdminUsersModals from "./components/SuperAdminUsersModals.jsx";

export default function SuperAdminUsers() {
  const {
    user,
    users,
    totalUsers,
    loading,
    actionLoading,
    modal,
    closeModal,
    handleRoleChange,
    handleCreateUser,
    handleDeleteUser,
    confirmDeleteUser,
    stats,
    searchQuery,
    roleFilter,
    activeModal,
    selectedUser,
    openCreateModal,
    openRoleModal,
    closeActiveModal,
    handleSearchChange,
    handleRoleFilterChange,
    handleRefresh,
    handleExportCsv,
  } = useUserDirectory();

  if (loading && users.length === 0) {
    return <PageLoader message="Loading users..." />;
  }

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <SuperAdminUsersHeader
          onExportCsv={handleExportCsv}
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

      <SuperAdminUsersModals
        activeModal={activeModal}
        closeActiveModal={closeActiveModal}
        handleCreateUser={handleCreateUser}
        actionLoading={actionLoading}
        selectedUser={selectedUser}
        handleRoleChange={handleRoleChange}
        confirmDeleteUser={confirmDeleteUser}
        modal={modal}
        closeModal={closeModal}
      />
    </div>
  );
}
