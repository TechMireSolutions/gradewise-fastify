"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { SCOPED_ASSESSMENTS_KEY, fetchScopedAssessmentsApi } from "@/features/assessments/api.js";
import useAuthStore from "@/features/auth/store.js";
import useAssessmentsStore from "@/features/assessments/store.js";
import useModal from "@/hooks/useModal.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import useAssessmentDialogs from "./useAssessmentDialogs.js";
import useCloneAssessment from "./useCloneAssessment.js";

/** `params` choose whose assessments to list, as for `fetchScopedAssessmentsApi`. Without them: the user's own. */
export default function useAssessmentList(params) {
  const own = useAssessmentsStore();
  const { getInstructorAssessments } = own;
  const isScoped = Boolean(params);
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  // Kept out of the store, which other pages use for the user's own assessments.
  const scoped = useQuery({
    queryKey: [SCOPED_ASSESSMENTS_KEY, userId, params],
    queryFn: async () => (await fetchScopedAssessmentsApi(params)).data?.data ?? [],
    enabled: isScoped,
    staleTime: 0,
  });
  const refreshScoped = () => queryClient.invalidateQueries({ queryKey: [SCOPED_ASSESSMENTS_KEY] });

  const { modal, showModal, closeModal } = useModal();
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const { cloningId, handleClone } = useCloneAssessment({ showModal });
  const dialogs = useAssessmentDialogs({ showModal, onDeleted: refreshScoped });

  // The store keeps the message, which the page shows.
  const loadAssessments = useCallback(() => getInstructorAssessments().catch(() => {}), [getInstructorAssessments]);

  useEffect(() => {
    if (!isScoped) loadAssessments();
  }, [isScoped, loadAssessments]);

  const assessments = isScoped ? scoped.data : own.assessments;
  const filteredAssessments = useMemo(() => {
    if (!Array.isArray(assessments)) return [];
    const query = searchTerm.trim().toLowerCase();
    if (!query) return assessments;
    return assessments.filter((assessment) =>
      [assessment.title, assessment.institute_name, isScoped && assessment.instructor_name].some(
        (text) => text && text.toLowerCase().includes(query)
      )
    );
  }, [assessments, searchTerm, isScoped]);

  const scopedError =
    scoped.isError && !scoped.data ? getErrorMessage(scoped.error, "The assessments could not be loaded.") : null;

  return {
    filteredAssessments,
    isFirstLoad: isScoped ? scoped.isPending : own.loading && own.assessments.length === 0,
    loading: isScoped ? scoped.isFetching : own.loading,
    loadError: isScoped ? scopedError : own.hasLoaded ? null : own.error,
    loadAssessments: isScoped ? scoped.refetch : loadAssessments,
    searchTerm,
    setSearchTerm,
    viewMode,
    setViewMode,
    cloningId,
    handleClone: async (assessmentId) => {
      await handleClone(assessmentId);
      refreshScoped();
    },
    dialogs,
    modal,
    closeModal,
  };
}
