"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import useAssessmentsStore from "@/features/assessments/store.js";
import useModal from "@/hooks/useModal.js";
import useAssessmentDialogs from "./useAssessmentDialogs.js";
import useCloneAssessment from "./useCloneAssessment.js";

export default function useAssessmentList() {
  const {
    assessments,
    loading,
    hasLoaded,
    error,
    getInstructorAssessments,
  } = useAssessmentsStore();

  const { modal, showModal, closeModal } = useModal();
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const { cloningId, handleClone } = useCloneAssessment({ showModal });
  const dialogs = useAssessmentDialogs({ showModal });

  // The store keeps the message, which the page shows.
  const loadAssessments = useCallback(() => getInstructorAssessments().catch(() => {}), [getInstructorAssessments]);

  useEffect(() => {
    loadAssessments();
  }, [loadAssessments]);

  const filteredAssessments = useMemo(() => {
    if (!Array.isArray(assessments)) return [];
    const query = searchTerm.trim().toLowerCase();
    if (!query) return assessments;
    return assessments.filter((a) =>
      a?.title?.toLowerCase().includes(query)
    );
  }, [assessments, searchTerm]);

  return {
    assessments,
    filteredAssessments,
    loading,
    loadError: hasLoaded ? null : error,
    loadAssessments,
    searchTerm,
    setSearchTerm,
    viewMode,
    setViewMode,
    cloningId,
    handleClone,
    dialogs,
    modal,
    closeModal,
  };
}
