"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ALL_ASSESSMENTS_KEY, fetchAllAssessmentsApi } from "@/features/assessments/api.js";
import useAssessmentScope from "@/features/assessments/scopeStore.js";
import useAuthStore from "@/features/auth/store.js";
import useAssessmentsStore from "@/features/assessments/store.js";
import useModal from "@/hooks/useModal.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import useAssessmentDialogs from "./useAssessmentDialogs.js";
import useCloneAssessment from "./useCloneAssessment.js";

export default function useAssessmentList() {
  const own = useAssessmentsStore();
  const { getInstructorAssessments } = own;
  const showsAll = useAssessmentScope().scope === "all";
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  // Kept out of the store, which other pages use for the user's own assessments.
  const all = useQuery({
    queryKey: [ALL_ASSESSMENTS_KEY, userId],
    queryFn: async () => (await fetchAllAssessmentsApi()).data?.data ?? [],
    enabled: showsAll,
    staleTime: 0,
  });
  const refreshAll = () => queryClient.invalidateQueries({ queryKey: [ALL_ASSESSMENTS_KEY] });

  const { modal, showModal, closeModal } = useModal();
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const { cloningId, handleClone } = useCloneAssessment({ showModal });
  const dialogs = useAssessmentDialogs({ showModal, onDeleted: refreshAll });

  // The store keeps the message, which the page shows.
  const loadAssessments = useCallback(() => getInstructorAssessments().catch(() => {}), [getInstructorAssessments]);

  useEffect(() => {
    loadAssessments();
  }, [loadAssessments]);

  const assessments = showsAll ? all.data : own.assessments;
  const filteredAssessments = useMemo(() => {
    if (!Array.isArray(assessments)) return [];
    const query = searchTerm.trim().toLowerCase();
    if (!query) return assessments;
    return assessments.filter(
      (a) =>
        a?.title?.toLowerCase().includes(query) ||
        (showsAll && a?.instructor_name?.toLowerCase().includes(query))
    );
  }, [assessments, searchTerm, showsAll]);

  const allError = all.isError && !all.data ? getErrorMessage(all.error, "The assessments could not be loaded.") : null;

  return {
    filteredAssessments,
    showsAll,
    isFirstLoad: showsAll ? all.isPending : own.loading && own.assessments.length === 0,
    loading: showsAll ? all.isFetching : own.loading,
    loadError: showsAll ? allError : own.hasLoaded ? null : own.error,
    loadAssessments: showsAll ? all.refetch : loadAssessments,
    searchTerm,
    setSearchTerm,
    viewMode,
    setViewMode,
    cloningId,
    handleClone: async (assessmentId) => {
      await handleClone(assessmentId);
      refreshAll();
    },
    dialogs,
    modal,
    closeModal,
  };
}
