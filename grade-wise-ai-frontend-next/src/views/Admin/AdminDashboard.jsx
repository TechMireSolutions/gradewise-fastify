"use client";

import { page, pageInner } from "@/lib/ui.js";
import UserManagementModals from "@/components/admin/UserManagementModals.jsx";
import { MONTHLY_CHART } from "@/components/analytics/AnalyticsContent.jsx";
import ResultsSnapshot from "@/components/analytics/ResultsSnapshot.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import NoticeModal from "@/components/ui/NoticeModal.jsx";
import { toMonthPoints } from "@/utils/analytics.js";
import AddNewLlmModal from "./components/AddNewLlmModal.jsx";
import AdminDashboardActivity from "./components/AdminDashboardActivity.jsx";
import AdminDashboardHeader from "./components/AdminDashboardHeader.jsx";
import AdminDashboardHighlights from "./components/AdminDashboardHighlights.jsx";
import AdminDashboardRecentUsers from "./components/AdminDashboardRecentUsers.jsx";
import useAdminDashboard from "./hooks/useAdminDashboard.js";

/** The one dashboard of admins and the super admin. */
export default function AdminDashboard() {
  const { management, apiConfig, healthStatus, results, instituteCount } = useAdminDashboard();

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <AdminDashboardHeader
          user={management.user}
          onOpenCreateModal={management.openCreateModal}
          onOpenSettingsModal={apiConfig.openSettingsModal}
        />

        <AdminDashboardHighlights
          totalUsers={management.totalUsers}
          stoppedUsers={management.stats.stopped}
          instituteCount={instituteCount}
          configuredKeyCount={apiConfig.providersWithKeys}
          healthStatus={healthStatus}
        />

        <ResultsSnapshot
          title="Results of all students"
          figures={results}
          points={toMonthPoints(results?.progress)}
          chart={MONTHLY_CHART}
          href="/admin/analytics"
        />

        <AdminDashboardRecentUsers management={management} />
        <AdminDashboardActivity />
      </MainLandmark>

      <UserManagementModals management={management} />
      <AddNewLlmModal
        isOpen={apiConfig.isSettingsModalOpen}
        onClose={apiConfig.closeSettingsModal}
        initialPurpose={apiConfig.purpose}
        initialProvider={apiConfig.provider}
        initialStep={apiConfig.modalInitialStep}
        aiState={apiConfig.aiState}
        configLoading={apiConfig.configLoading}
        onSaveLlm={apiConfig.handleSaveLlm}
        onTestInlineKey={apiConfig.handleTestInlineKey}
        totalPdfKeys={apiConfig.totalPdfKeys}
        totalTextKeys={apiConfig.totalTextKeys}
      />
      <NoticeModal modal={apiConfig.modal} onClose={apiConfig.closeModal} />
    </div>
  );
}
