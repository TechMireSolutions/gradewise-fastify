"use client";

import { page, pageInner } from "@/lib/ui.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageLoader from "@/components/ui/PageLoader.jsx";
import useSuperAdminDashboard from "./hooks/useSuperAdminDashboard.js";
import SuperAdminDashboardHeader from "./components/SuperAdminDashboardHeader.jsx";
import SuperAdminDashboardHighlights from "./components/SuperAdminDashboardHighlights.jsx";
import SuperAdminDashboardPortals from "./components/SuperAdminDashboardPortals.jsx";
import SuperAdminDashboardRecentUsers from "./components/SuperAdminDashboardRecentUsers.jsx";
import SuperAdminDashboardModals from "./components/SuperAdminDashboardModals.jsx";

export default function SuperAdminDashboard() {
  const {
    user,
    users,
    totalUsers,
    loading: usersLoading,
    actionLoading,
    modal,
    closeModal,
    handleRoleChange,
    handleCreateUser,
    handleDeleteUser,
    confirmDeleteUser,
    activeModal,
    selectedUser,
    openCreateModal,
    openRoleModal,
    closeActiveModal,
    apiConfig,
    healthStatus,
    assessments,
    attempts,
    configuredKeyCount,
    recentUsers,
  } = useSuperAdminDashboard();

  if (usersLoading && users.length === 0) {
    return <PageLoader message="Loading Super Admin Command Center..." />;
  }

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <SuperAdminDashboardHeader
          user={user}
          healthStatus={healthStatus}
          onOpenCreateModal={openCreateModal}
          onOpenSettingsModal={apiConfig.openSettingsModal}
        />

        <SuperAdminDashboardHighlights
          totalUsers={totalUsers}
          configuredKeyCount={configuredKeyCount}
          assessments={assessments}
          attempts={attempts}
          healthStatus={healthStatus}
        />

        <SuperAdminDashboardPortals
          totalUsers={totalUsers}
          configuredKeyCount={configuredKeyCount}
          assessments={assessments}
          healthStatus={healthStatus}
        />

        <SuperAdminDashboardRecentUsers
          user={user}
          recentUsers={recentUsers}
          totalUsers={totalUsers}
          actionLoading={actionLoading}
          onOpenRoleModal={openRoleModal}
          onDelete={handleDeleteUser}
        />
      </MainLandmark>

      <SuperAdminDashboardModals
        activeModal={activeModal}
        closeActiveModal={closeActiveModal}
        handleCreateUser={handleCreateUser}
        actionLoading={actionLoading}
        selectedUser={selectedUser}
        handleRoleChange={handleRoleChange}
        confirmDeleteUser={confirmDeleteUser}
        apiConfig={apiConfig}
        modal={modal}
        closeModal={closeModal}
      />
    </div>
  );
}
