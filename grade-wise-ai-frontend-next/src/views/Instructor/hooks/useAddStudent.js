"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import useAssessmentStore from "@/features/assessments/store.js";
import { fetchStudentsApi } from "@/features/auth/api.js";
import useUnenrollStudent from "@/hooks/useUnenrollStudent.js";
import useStudentImport from "@/components/student-import/hooks/useStudentImport.js";
import useModal from "@/hooks/useModal.js";
import useRegisterStudent from "./useRegisterStudent.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const NO_STUDENTS = [];

/** Data of the Students page: registering accounts, and enrolling students in a chosen assessment. */
export default function useAddStudent() {
  const {
    getEnrolledStudents,
    enrolledStudents: storedStudents,
    rosterAssessmentId,
    assessments,
    hasLoaded: hasAssessments,
    getInstructorAssessments,
  } = useAssessmentStore();

  const [mode, setMode] = useState("register");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState("");
  const [importAssessmentId, setImportAssessmentId] = useState("");
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [registeredStudents, setRegisteredStudents] = useState([]);
  const [registeredLoading, setRegisteredLoading] = useState(true);
  const [registeredError, setRegisteredError] = useState(null);
  const [enrolledError, setEnrolledError] = useState(null);
  const [assessmentsError, setAssessmentsError] = useState(null);
  const { modal, showModal, closeModal } = useModal();

  const loadRegisteredStudents = useCallback(async () => {
    setRegisteredLoading(true);
    setRegisteredError(null);
    try {
      const res = await fetchStudentsApi();
      const list = res.data?.students;
      setRegisteredStudents(Array.isArray(list) ? list : []);
    } catch (err) {
      setRegisteredError(getErrorMessage(err, "Registered students could not be loaded."));
    } finally {
      setRegisteredLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRegisteredStudents();
  }, [loadRegisteredStudents]);

  const loadAssessments = useCallback(() => {
    setAssessmentsError(null);
    return getInstructorAssessments().catch((err) =>
      setAssessmentsError(getErrorMessage(err, "Your assessments could not be loaded."))
    );
  }, [getInstructorAssessments]);

  useEffect(() => {
    if (!hasAssessments) loadAssessments();
  }, [hasAssessments, loadAssessments]);

  useEffect(() => {
    if (!selectedAssessmentId && assessments.length > 0) {
      setSelectedAssessmentId(String(assessments[0].id));
    }
  }, [selectedAssessmentId, assessments]);

  const activeAssessmentId = selectedAssessmentId ? Number(selectedAssessmentId) : null;

  const enrolledStudents =
    activeAssessmentId && rosterAssessmentId === String(activeAssessmentId) ? storedStudents : NO_STUDENTS;

  // Only the assessment asked for last may change what the list says about itself.
  const latestRoster = useRef(null);
  const loadEnrolled = useCallback(async () => {
    latestRoster.current = activeAssessmentId;
    if (!activeAssessmentId) return;
    const isLatest = () => latestRoster.current === activeAssessmentId;
    setStudentsLoading(true);
    setEnrolledError(null);
    try {
      await getEnrolledStudents(activeAssessmentId);
    } catch (err) {
      if (isLatest()) setEnrolledError(getErrorMessage(err, "Enrolled students could not be loaded."));
    } finally {
      if (isLatest()) setStudentsLoading(false);
    }
  }, [activeAssessmentId, getEnrolledStudents]);

  useEffect(() => {
    loadEnrolled();
  }, [loadEnrolled]);

  const unenroll = useUnenrollStudent({ assessmentId: activeAssessmentId, showModal });

  const registration = useRegisterStudent({ showModal, onRegistered: loadRegisteredStudents });

  const studentImport = useStudentImport({
    assessmentId: importAssessmentId,
    onImported: () => {
      loadRegisteredStudents();
      loadEnrolled();
    },
  });

  return {
    mode,
    setMode,
    selectedAssessmentId,
    setSelectedAssessmentId,
    activeAssessmentId,
    enrolledStudents,
    studentsLoading,
    registeredStudents,
    registeredLoading,
    registration,
    studentImport,
    importAssessmentId,
    setImportAssessmentId,
    assessments,
    unenroll,
    assessmentsError,
    retryAssessments: loadAssessments,
    enrolledError,
    retryEnrolled: loadEnrolled,
    registeredError,
    retryRegistered: loadRegisteredStudents,
    modal,
    closeModal,
  };
}
