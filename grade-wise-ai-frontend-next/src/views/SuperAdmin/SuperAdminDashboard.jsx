"use client";

import { page, pageInner } from "@/lib/ui.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useSuperAdminDashboard from "./hooks/useSuperAdminDashboard.js";
import SuperAdminDashboardHeader from "./components/SuperAdminDashboardHeader.jsx";
import SuperAdminDashboardHighlights from "./components/SuperAdminDashboardHighlights.jsx";
import SuperAdminDashboardRecentUsers from "./components/SuperAdminDashboardRecentUsers.jsx";
import SuperAdminDashboardModals from "./components/SuperAdminDashboardModals.jsx";

export default function SuperAdminDashboard() {
  const {
    management,
    apiConfig,
    healthStatus,
    assessments,
    attempts,
    configuredKeyCount,
    recentUsers,
  } = useSuperAdminDashboard();
  const { user, totalUsers, actionLoading } = management;

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <SuperAdminDashboardHeader
          user={user}
          onOpenCreateModal={management.openCreateModal}
          onOpenSettingsModal={apiConfig.openSettingsModal}
        />

        <SuperAdminDashboardHighlights
          totalUsers={totalUsers}
          configuredKeyCount={configuredKeyCount}
          assessments={assessments}
          attempts={attempts}
          healthStatus={healthStatus}
        />

        <SuperAdminDashboardRecentUsers
          user={user}
          recentUsers={recentUsers}
          hasLoaded={management.hasLoaded}
          loadError={management.loadError}
          onRetry={() => management.fetchUsers()}
          retrying={management.loading}
          actionLoading={actionLoading}
          onOpenRoleModal={management.openRoleModal}
          onDelete={management.handleDeleteUser}
        />
      </MainLandmark>

      <SuperAdminDashboardModals management={management} apiConfig={apiConfig} />
    </div>
  );
}
