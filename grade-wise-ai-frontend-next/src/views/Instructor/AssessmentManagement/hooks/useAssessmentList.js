"use client";

import { useState, useEffect, useMemo } from "react";
import useAssessmentsStore from "@/features/assessments/store.js";
import useModal from "@/hooks/useModal.js";
import useAssessmentDialogs from "./useAssessmentDialogs.js";
import useCloneAssessment from "./useCloneAssessment.js";

export default function useAssessmentList() {
  const {
    assessments,
    loading,
    getInstructorAssessments,
  } = useAssessmentsStore();

  const { modal, showModal, closeModal } = useModal();
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState("table");
  const { cloningId, handleClone } = useCloneAssessment({ showModal });
  const dialogs = useAssessmentDialogs({ showModal });

  useEffect(() => {
    getInstructorAssessments();
  }, [getInstructorAssessments]);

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
