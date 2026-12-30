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
    management,
    apiConfig,
    healthStatus,
    assessments,
    attempts,
    configuredKeyCount,
    recentUsers,
  } = useSuperAdminDashboard();
  const { user, users, totalUsers, loading: usersLoading, actionLoading } = management;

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
          onOpenRoleModal={management.openRoleModal}
          onDelete={management.handleDeleteUser}
        />
      </MainLandmark>

      <SuperAdminDashboardModals management={management} apiConfig={apiConfig} />
    </div>
  );
}
