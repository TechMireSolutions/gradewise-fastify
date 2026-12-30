"use client";

import { page, pageInner } from "@/lib/ui.js";
import Modal from "@/components/ui/Modal.jsx";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useUserDirectory from "@/hooks/useUserDirectory.js";
import AdminHeader from "./components/AdminHeader.jsx";
import AdminStatsSection from "./components/AdminStatsSection.jsx";
import AdminUsersSection from "./components/AdminUsersSection.jsx";
import AddUserModal from "@/views/SuperAdmin/components/AddUserModal.jsx";
import ChangeRoleModal from "@/views/SuperAdmin/components/ChangeRoleModal.jsx";

export default function AdminDashboard() {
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
          onRoleChange={handleRoleChange}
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

      <AddUserModal
        isOpen={activeModal === "create"}
        onClose={closeActiveModal}
        onSubmit={handleCreateUser}
        loading={actionLoading === "create"}
      />

      <ChangeRoleModal
        isOpen={activeModal === "role"}
        onClose={closeActiveModal}
        user={selectedUser}
        onRoleChange={handleRoleChange}
        loading={Boolean(actionLoading && actionLoading.startsWith("role-"))}
      />

      <Modal
        isOpen={modal.isOpen}
        onClose={closeModal}
        type={modal.type}
        title={modal.title}
      >
        {modal.message}
      </Modal>
    </div>
  );
}
