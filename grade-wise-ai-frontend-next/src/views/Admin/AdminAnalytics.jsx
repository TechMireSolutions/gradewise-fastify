"use client";

import { page, pageInner } from "@/lib/ui.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import ErrorState from "@/components/ui/ErrorState.jsx";
import PageLoader from "@/components/ui/PageLoader.jsx";
import useAdminAnalytics from "./hooks/useAdminAnalytics.js";
import AdminAnalyticsHeader from "./components/AdminAnalyticsHeader.jsx";
import AdminAnalyticsKpis from "./components/AdminAnalyticsKpis.jsx";
import AdminAnalyticsBreakdown from "./components/AdminAnalyticsBreakdown.jsx";
import SiteAnalytics from "@/components/analytics/SiteAnalytics.jsx";
import AdminAnalyticsJumpLinks from "./components/AdminAnalyticsJumpLinks.jsx";

export default function AdminAnalytics() {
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
  } = useAdminAnalytics();

  if (!overview && !error) {
    return <PageLoader message="Loading platform analytics..." />;
  }

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <AdminAnalyticsHeader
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
            <AdminAnalyticsKpis
              assessments={assessments}
              attempts={attempts}
              executionRate={executionRate}
            />

            <AdminAnalyticsBreakdown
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

        <section aria-label="Results" className="mt-10">
          <h2 className="mb-4 text-xl font-semibold text-foreground">Results by institute and teacher</h2>
          <SiteAnalytics />
        </section>

        <AdminAnalyticsJumpLinks />
      </MainLandmark>
    </div>
  );
}
