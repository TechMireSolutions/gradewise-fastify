"use client";

import { page, pageInner } from "@/lib/ui.js";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import ErrorState from "@/components/ui/ErrorState.jsx";
import { MONTHLY_CHART } from "@/components/analytics/AnalyticsContent.jsx";
import ResultsSnapshot from "@/components/analytics/ResultsSnapshot.jsx";
import { useTeacherSummary } from "@/hooks/useAnalytics.js";
import { useMyInstitutes } from "@/hooks/useInstitutes.js";
import { toMonthPoints } from "@/utils/analytics.js";
import InstituteKeyNotice from "./Institutes/components/InstituteKeyNotice.jsx";
import useInstructorDashboard from "./hooks/useInstructorDashboard.js";
import AssignedWork from "./components/AssignedWork.jsx";
import InstructorHeader from "./components/InstructorHeader.jsx";
import InstructorStats from "./components/InstructorStats.jsx";
import InstructorQuickActions from "./components/InstructorQuickActions.jsx";
import InstructorRecentAssessments from "./components/InstructorRecentAssessments.jsx";
import AssessmentDialogs from "./AssessmentManagement/components/AssessmentDialogs.jsx";

function InstructorDashboard() {
  const {
    user,
    assessments,
    overview,
    isInitialLoading,
    overviewFailed,
    overviewError,
    isRetryingOverview,
    retryOverview,
    assessmentsError,
    isRetrying,
    loadDashboard,
    modal,
    closeModal,
    dialogs,
  } = useInstructorDashboard();
  const { institutes } = useMyInstitutes();
  const { data: summary } = useTeacherSummary();

  return (
    <div className={page}>
      <MainLandmark className={pageInner}>
        <InstructorHeader userName={user?.name} />
        {institutes.map((institute) => (
          <InstituteKeyNotice key={institute.id} institute={institute} showName className="mb-6" />
        ))}

        {overviewFailed ? (
          <ErrorState
            title="Could not load your figures"
            message={overviewError ?? undefined}
            onRetry={retryOverview}
            retrying={isRetryingOverview}
            className="mb-8"
          />
        ) : (
          <InstructorStats overview={overview} loading={isInitialLoading} />
        )}

        <AssignedWork assessments={assessments} />
        <ResultsSnapshot
          title="Results of your students"
          figures={summary}
          points={toMonthPoints(summary?.progress)}
          chart={MONTHLY_CHART}
          href="/instructor/analytics"
        />
        <InstructorQuickActions />

        <InstructorRecentAssessments
          assessments={assessments}
          loading={isInitialLoading}
          error={assessmentsError}
          onRetry={loadDashboard}
          retrying={isRetrying}
          onOpenDelete={dialogs.requestDelete}
          onOpenPaper={dialogs.openPaper}
        />
      </MainLandmark>

      <AssessmentDialogs dialogs={dialogs} modal={modal} onCloseModal={closeModal} />
    </div>
  );
}

export default InstructorDashboard;
