"use client";

import { page, pageInner } from "@/lib/ui.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import PageLoader from "@/components/ui/PageLoader.jsx";
import SystemDiagnosticsModal from "./components/SystemDiagnosticsModal.jsx";
import SuperAdminSystemHeader from "./components/SuperAdminSystemHeader.jsx";
import SuperAdminSystemBanner from "./components/SuperAdminSystemBanner.jsx";
import SuperAdminSystemServices from "./components/SuperAdminSystemServices.jsx";
import SuperAdminSystemSecurity from "./components/SuperAdminSystemSecurity.jsx";
import useSystemHealth from "./hooks/useSystemHealth.js";

export default function SuperAdminSystem() {
  const {
    healthData,
    loading,
    refreshing,
    autoProbe,
    toggleAutoProbe,
    handleRefresh,
    showDiagnosticsModal,
    openDiagnosticsModal,
    closeDiagnosticsModal,
  } = useSystemHealth();

  if (loading && !healthData) {
    return <PageLoader message="Probing infrastructure health..." />;
  }

  const isHealthy = healthData?.status === "ok";
  const checks = healthData?.checks || {};

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <SuperAdminSystemHeader
          isHealthy={isHealthy}
          autoProbe={autoProbe}
          refreshing={refreshing}
          onToggleAutoProbe={toggleAutoProbe}
          onRefresh={handleRefresh}
          onOpenDiagnostics={openDiagnosticsModal}
        />
        <SuperAdminSystemBanner isHealthy={isHealthy} healthData={healthData} />
        <SuperAdminSystemServices checks={checks} />
        <SuperAdminSystemSecurity />
        <SystemDiagnosticsModal
          isOpen={showDiagnosticsModal}
          onClose={closeDiagnosticsModal}
          healthData={healthData}
        />
      </MainLandmark>
    </div>
  );
}
