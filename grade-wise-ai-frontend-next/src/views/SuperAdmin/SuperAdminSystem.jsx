"use client";

import { page, pageInner } from "@/lib/ui.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import ErrorState from "@/components/ui/ErrorState.jsx";
import PageLoader from "@/components/ui/PageLoader.jsx";
import SystemDiagnosticsModal from "./components/SystemDiagnosticsModal.jsx";
import SuperAdminSystemHeader from "./components/SuperAdminSystemHeader.jsx";
import SuperAdminSystemBanner from "./components/SuperAdminSystemBanner.jsx";
import SuperAdminSystemServices from "./components/SuperAdminSystemServices.jsx";
import { getHealthStatus } from "./constants/systemServices.js";
import useSystemHealth from "./hooks/useSystemHealth.js";

export default function SuperAdminSystem() {
  const {
    healthData,
    loading,
    refreshing,
    autoRefresh,
    toggleAutoRefresh,
    handleRefresh,
    showDiagnosticsModal,
    openDiagnosticsModal,
    closeDiagnosticsModal,
  } = useSystemHealth();

  if (loading && !healthData) {
    return <PageLoader message="Checking system health..." />;
  }

  const healthStatus = getHealthStatus(healthData);

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <SuperAdminSystemHeader
          healthStatus={healthStatus}
          autoRefresh={autoRefresh}
          refreshing={refreshing}
          onToggleAutoRefresh={toggleAutoRefresh}
          onRefresh={handleRefresh}
          onOpenDiagnostics={openDiagnosticsModal}
        />
        {healthStatus === "unreachable" ? (
          <ErrorState
            title="Cannot reach the server"
            message={healthData?.error}
            onRetry={handleRefresh}
            retrying={refreshing}
          />
        ) : (
          <>
            <SuperAdminSystemBanner isHealthy={healthStatus === "ok"} healthData={healthData} />
            <SuperAdminSystemServices checks={healthData.checks} />
          </>
        )}
        <SystemDiagnosticsModal
          isOpen={showDiagnosticsModal}
          onClose={closeDiagnosticsModal}
          healthData={healthData}
        />
      </MainLandmark>
    </div>
  );
}
