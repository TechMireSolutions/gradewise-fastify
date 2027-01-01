"use client";

import { page, pageInner } from "@/lib/ui.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import ErrorState from "@/components/ui/ErrorState.jsx";
import PageLoader from "@/components/ui/PageLoader.jsx";
import SystemDiagnosticsModal from "./components/SystemDiagnosticsModal.jsx";
import AdminSystemHeader from "./components/AdminSystemHeader.jsx";
import AdminSystemBanner from "./components/AdminSystemBanner.jsx";
import AdminSystemServices from "./components/AdminSystemServices.jsx";
import EmailAccountCard from "./components/EmailAccountCard.jsx";
import { hasRole } from "@/config/roles.js";
import useAuthStore from "@/features/auth/store.js";
import { getHealthStatus } from "./constants/systemServices.js";
import useSystemHealth from "./hooks/useSystemHealth.js";

export default function AdminSystem() {
  const user = useAuthStore((state) => state.user);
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
      <MainLandmark className={pageInner}>
        <AdminSystemHeader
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
            <AdminSystemBanner isHealthy={healthStatus === "ok"} healthData={healthData} />
            <AdminSystemServices checks={healthData.checks} />
            {hasRole(user?.role, "super_admin") && <EmailAccountCard userId={user.id} onChange={handleRefresh} />}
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
