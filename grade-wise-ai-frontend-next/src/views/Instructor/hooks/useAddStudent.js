"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import useAssessmentStore from "@/features/assessments/store.js";
import useAuthStore from "@/features/auth/store.js";
import { fetchStudentsApi } from "@/features/auth/api.js";
import useUnenrollStudent from "@/hooks/useUnenrollStudent.js";
import useModal from "@/hooks/useModal.js";
import useFormFields from "@/hooks/useFormFields.js";
import {
  registerStudentSchema,
  enrollStudentSchema,
} from "@/schemas/studentSchemas.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const REGISTER_FIELD_IDS = {
  name: "student-name",
  email: "student-email",
  password: "student-password",
  confirmPassword: "student-confirmPassword",
};
const ENROLL_FIELD_IDS = { email: "enroll-email" };
const NO_STUDENTS = [];

/**
 * Registering and enrolling students. With `assessmentId` (an assessment's own
 * enroll page) a new student is also enrolled there; without it, registering only
 * creates the account.
 */
export default function useAddStudent({ assessmentId, onStudentAdded }) {
  const {
    enrollStudent,
    getEnrolledStudents,
    enrolledStudents: storedStudents,
    rosterAssessmentId,
    assessments,
    hasLoaded: hasAssessments,
    getInstructorAssessments,
  } = useAssessmentStore();
  const registerStudent = useAuthStore((state) => state.registerStudent);

  const [mode, setMode] = useState(assessmentId ? "enroll" : "register");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(
    assessmentId ? String(assessmentId) : ""
  );
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [registeredStudents, setRegisteredStudents] = useState([]);
  const [registeredLoading, setRegisteredLoading] = useState(true);
  const [registeredError, setRegisteredError] = useState(null);
  const [enrolledError, setEnrolledError] = useState(null);
  const [assessmentsError, setAssessmentsError] = useState(null);
  const { formData, errors, handleChange, resetForm, validate } = useFormFields(
    { name: "", email: "", password: "", confirmPassword: "" },
    mode === "register" ? REGISTER_FIELD_IDS : ENROLL_FIELD_IDS
  );
  const [isLoading, setIsLoading] = useState(false);
  const [isEnrolling, setIsEnrolling] = useState(false);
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
    if (!assessmentId && !hasAssessments) loadAssessments();
  }, [assessmentId, hasAssessments, loadAssessments]);

  useEffect(() => {
    if (!assessmentId && !selectedAssessmentId && assessments.length > 0) {
      setSelectedAssessmentId(String(assessments[0].id));
    }
  }, [assessmentId, selectedAssessmentId, assessments]);

  const activeAssessmentId = assessmentId || (selectedAssessmentId ? Number(selectedAssessmentId) : null);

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

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!validate(registerStudentSchema)) return;

    const email = formData.email.trim();
    setIsLoading(true);
    try {
      await registerStudent({ name: formData.name.trim(), email, password: formData.password });
    } catch (err) {
      showModal("error", "Registration Failed", getErrorMessage(err, "Registration failed. Please try again."));
      setIsLoading(false);
      return;
    }

    // The account exists from here on, whatever happens next.
    resetForm();
    await loadRegisteredStudents();
    if (!assessmentId) {
      showModal("success", "Success", "Student registered successfully!");
    } else {
      try {
        await enrollStudent(assessmentId, email);
        await getEnrolledStudents(assessmentId).catch(() => {});
        onStudentAdded?.();
        showModal("success", "Success", "Student registered and enrolled successfully!");
      } catch (err) {
        setMode("enroll");
        handleChange({ target: { name: "email", value: email } });
        showModal(
          "warning",
          "Registered, Not Enrolled",
          `The account was created, but the student is not in this assessment yet: ${getErrorMessage(err)} Try again with the enroll form.`
        );
      }
    }
    setIsLoading(false);
  };

  const handleEnroll = async (e) => {
    e.preventDefault();
    if (!activeAssessmentId) {
      showModal("error", "Selection Required", "Please select an assessment to enroll the student into.");
      return;
    }
    if (!validate(enrollStudentSchema)) return;

    setIsEnrolling(true);
    try {
      await enrollStudent(activeAssessmentId, formData.email.trim());
      await Promise.all([
        getEnrolledStudents(activeAssessmentId).catch(() => {}),
        loadRegisteredStudents(),
      ]);
      onStudentAdded?.();
      resetForm();
      showModal("success", "Success", "Student enrolled successfully!");
    } catch (err) {
      showModal("error", "Enrollment Failed", getErrorMessage(err, "Enrollment failed. Please try again."));
    } finally {
      setIsEnrolling(false);
    }
  };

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
    formData,
    errors,
    isLoading,
    enrollLoading: isEnrolling,
    assessments,
    handleChange,
    handleRegister,
    handleEnroll,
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
