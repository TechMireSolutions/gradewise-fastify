"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import useAuthStore from "@/features/auth/store.js";
import { fetchStudentsApi } from "@/features/auth/api.js";
import useModal from "@/hooks/useModal.js";
import useFormFields from "@/hooks/useFormFields.js";
import {
  registerStudentSchema,
  enrollStudentSchema,
} from "@/schemas/studentSchemas.js";
import { getDestinationRoute } from "@/utils/redirectByRole.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const REGISTER_FIELD_IDS = {
  name: "student-name",
  email: "student-email",
  password: "student-password",
  confirmPassword: "student-confirmPassword",
};
const ENROLL_FIELD_IDS = { email: "enroll-email" };

export default function useAddStudent({ assessmentId, onStudentAdded }) {
  const router = useRouter();
  const {
    enrollStudent,
    unenrollStudent,
    getEnrolledStudents,
    enrolledStudents,
    assessments,
    getInstructorAssessments,
    loading: enrollLoading,
  } = useAssessmentStore();
  const { registerStudent, user: currentUser } = useAuthStore();

  const [mode, setMode] = useState(assessmentId ? "enroll" : "register");
  const [selectedAssessmentId, setSelectedAssessmentId] = useState(
    assessmentId ? String(assessmentId) : ""
  );
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [registeredStudents, setRegisteredStudents] = useState([]);
  const [registeredLoading, setRegisteredLoading] = useState(false);
  const { formData, errors, handleChange, resetForm, validate } = useFormFields(
    { name: "", email: "", password: "", confirmPassword: "" },
    mode === "register" ? REGISTER_FIELD_IDS : ENROLL_FIELD_IDS
  );
  const [isLoading, setIsLoading] = useState(false);
  const { modal, showModal: openModal, closeModal } = useModal();

  const loadRegisteredStudents = useCallback(async () => {
    setRegisteredLoading(true);
    try {
      const res = await fetchStudentsApi();
      const list = res.data?.students;
      setRegisteredStudents(Array.isArray(list) ? list : []);
    } catch {
      // ignore fetch error
    } finally {
      setRegisteredLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRegisteredStudents();
  }, [loadRegisteredStudents]);

  useEffect(() => {
    if (!assessmentId && assessments.length === 0) {
      getInstructorAssessments().catch(() => {});
    }
  }, [assessmentId, assessments.length, getInstructorAssessments]);

  useEffect(() => {
    if (!assessmentId && !selectedAssessmentId && assessments.length > 0) {
      setSelectedAssessmentId(String(assessments[0].id));
    }
  }, [assessmentId, selectedAssessmentId, assessments]);

  const activeAssessmentId = assessmentId || (selectedAssessmentId ? Number(selectedAssessmentId) : null);

  useEffect(() => {
    if (!activeAssessmentId) return;
    let cancelled = false;
    setStudentsLoading(true);
    getEnrolledStudents(activeAssessmentId)
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setStudentsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeAssessmentId, getEnrolledStudents]);

  const showModal = useCallback(
    (type, title, message, redirect = false) => {
      openModal(type, title, message);

      if (type === "success" && redirect) {
        setTimeout(() => {
          closeModal();
          router.push(getDestinationRoute(currentUser?.role ?? "instructor"));
        }, 1500);
      }
    },
    [openModal, closeModal, currentUser, router]
  );

  const handleRegister = async (e) => {
    e.preventDefault();
    if (!validate(registerStudentSchema)) return;

    const email = formData.email.trim();
    setIsLoading(true);
    try {
      await registerStudent({ name: formData.name.trim(), email, password: formData.password });
      await loadRegisteredStudents();

      if (activeAssessmentId) {
        await enrollStudent(activeAssessmentId, email);
        await getEnrolledStudents(activeAssessmentId).catch(() => {});
        onStudentAdded?.();
        resetForm();
        showModal("success", "Success", "Student registered and enrolled successfully!");
      } else {
        resetForm();
        showModal("success", "Success", "Student registered successfully!", true);
      }
    } catch (err) {
      showModal("error", "Registration Failed", getErrorMessage(err, "Registration failed. Please try again."));
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnroll = async (e) => {
    e.preventDefault();
    if (!activeAssessmentId) {
      showModal("error", "Selection Required", "Please select an assessment to enroll the student into.");
      return;
    }
    if (!validate(enrollStudentSchema)) return;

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
    }
  };

  const handleUnenroll = async (studentId) => {
    if (!activeAssessmentId) return;
    try {
      await unenrollStudent(activeAssessmentId, studentId);
      await getEnrolledStudents(activeAssessmentId).catch(() => {});
    } catch (err) {
      showModal("error", "Error", getErrorMessage(err, "Failed to remove student."));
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
    enrollLoading,
    assessments,
    handleChange,
    handleRegister,
    handleEnroll,
    handleUnenroll,
    modal,
    closeModal,
  };
}
