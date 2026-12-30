"use client";

import { page, pageInner } from "@/lib/ui.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import ErrorState from "@/components/ui/ErrorState.jsx";
import PageLoader from "@/components/ui/PageLoader.jsx";
import useSuperAdminAnalytics from "./hooks/useSuperAdminAnalytics.js";
import SuperAdminAnalyticsHeader from "./components/SuperAdminAnalyticsHeader.jsx";
import SuperAdminAnalyticsKpis from "./components/SuperAdminAnalyticsKpis.jsx";
import SuperAdminAnalyticsBreakdown from "./components/SuperAdminAnalyticsBreakdown.jsx";
import SuperAdminAnalyticsJumpLinks from "./components/SuperAdminAnalyticsJumpLinks.jsx";

export default function SuperAdminAnalytics() {
  const {
    overview,
    error,
    refreshing,
    handleRefresh,
    users,
    assessments,
    attempts,
    superAdminCount,
    executionRate,
    completionRate,
    verificationRate,
  } = useSuperAdminAnalytics();

  if (!overview && !error) {
    return <PageLoader message="Loading platform analytics..." />;
  }

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <SuperAdminAnalyticsHeader
          refreshing={refreshing}
          onRefresh={handleRefresh}
        />

        {error && (
          <ErrorState
            title="Could not load the latest analytics"
            message={error}
            onRetry={handleRefresh}
            retrying={refreshing}
            className="mb-8"
          />
        )}

        {overview && (
          <>
            <SuperAdminAnalyticsKpis
              assessments={assessments}
              attempts={attempts}
              executionRate={executionRate}
            />

            <SuperAdminAnalyticsBreakdown
              users={users}
              assessments={assessments}
              attempts={attempts}
              superAdminCount={superAdminCount}
              executionRate={executionRate}
              completionRate={completionRate}
              verificationRate={verificationRate}
            />
          </>
        )}

        <SuperAdminAnalyticsJumpLinks />
      </MainLandmark>
    </div>
  );
}
