import { useState, useEffect, useCallback } from "react";
import useAuthStore from "@/features/auth/store.js";
import useAssessmentStore from "@/features/assessments/store.js";
import useInstructorAnalyticsStore from "@/features/instructor-analytics/store.js";
import useModal from "@/hooks/useModal.js";
import useAssessmentDialogs from "../AssessmentManagement/hooks/useAssessmentDialogs.js";

export default function useInstructorDashboard() {
  const { user } = useAuthStore();
  const { assessments, hasLoaded, loading, error, getInstructorAssessments } = useAssessmentStore();
  const { overview, hasLoaded: hasOverview, getInstructorOverview } = useInstructorAnalyticsStore();
  const { modal, showModal, closeModal } = useModal();

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const dialogs = useAssessmentDialogs({
    showModal,
    onDeleted: () => getInstructorOverview(true),
  });

  // Each store keeps its own error, so one failed request does not hide the other's data.
  const loadDashboard = useCallback(async () => {
    await Promise.allSettled([getInstructorAssessments(), getInstructorOverview()]);
    setIsInitialLoading(false);
  }, [getInstructorAssessments, getInstructorOverview]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  return {
    user,
    assessments,
    overview: hasOverview ? overview : null,
    isInitialLoading,
    assessmentsError: hasLoaded ? null : error,
    isRetrying: loading,
    loadDashboard,
    modal,
    closeModal,
    dialogs,
  };
}
