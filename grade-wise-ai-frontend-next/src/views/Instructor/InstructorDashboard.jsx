"use client";

import { page, pageInner } from "@/lib/ui.js";
import AmbientBackground from "@/components/layout/AmbientBackground.jsx";
import MainLandmark from "@/components/layout/MainLandmark.jsx";
import useInstructorDashboard from "./hooks/useInstructorDashboard.js";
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
    assessmentsError,
    isRetrying,
    loadDashboard,
    modal,
    closeModal,
    dialogs,
  } = useInstructorDashboard();

  return (
    <div className={page}>
      <AmbientBackground />

      <MainLandmark className={pageInner}>
        <InstructorHeader userName={user?.name} />

        <InstructorStats
          overview={overview}
          loading={isInitialLoading}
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
