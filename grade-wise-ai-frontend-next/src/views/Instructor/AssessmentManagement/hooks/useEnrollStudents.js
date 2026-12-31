"use client";

import { useState, useEffect, useMemo, useCallback } from "react";
import useAssessmentStore from "@/features/assessments/store.js";
import useUnenrollStudent from "@/hooks/useUnenrollStudent.js";
import useModal from "@/hooks/useModal.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const NO_STUDENTS = [];

export default function useEnrollStudents(assessmentId) {
  const { getEnrolledStudents, enrolledStudents: storedStudents, rosterAssessmentId, loading } = useAssessmentStore();
  // Until the first request starts, the store may hold another assessment's students.
  const isOwnRoster = rosterAssessmentId === String(assessmentId);
  const enrolledStudents = isOwnRoster ? storedStudents : NO_STUDENTS;
  const { modal, showModal, closeModal } = useModal();
  const [searchTerm, setSearchTerm] = useState("");
  const [loadError, setLoadError] = useState(null);
  const [loadedId, setLoadedId] = useState(null);
  const unenroll = useUnenrollStudent({ assessmentId, showModal });

  const fetchStudents = useCallback(async () => {
    if (!assessmentId) return;
    try {
      await getEnrolledStudents(assessmentId);
      setLoadError(null);
      setLoadedId(assessmentId);
    } catch (err) {
      setLoadError(getErrorMessage(err, "The list could not be loaded."));
    }
  }, [assessmentId, getEnrolledStudents]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  const filteredStudents = useMemo(() => {
    if (!Array.isArray(enrolledStudents)) return [];
    const query = searchTerm.trim().toLowerCase();
    if (!query) return enrolledStudents;
    return enrolledStudents.filter(
      (s) =>
        s?.name?.toLowerCase().includes(query) ||
        s?.email?.toLowerCase().includes(query)
    );
  }, [enrolledStudents, searchTerm]);

  return {
    enrolledStudents,
    filteredStudents,
    loading: loading || !isOwnRoster,
    /** Whether the list has loaded, so that its length is a real count. */
    hasRoster: isOwnRoster && loadedId === assessmentId,
    searchTerm,
    setSearchTerm,
    unenroll,
    loadError,
    fetchStudents,
    modal,
    showModal,
    closeModal,
  };
}
