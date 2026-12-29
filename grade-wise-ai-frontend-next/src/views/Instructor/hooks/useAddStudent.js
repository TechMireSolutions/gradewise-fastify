"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import useAssessmentStore from "@/features/assessments/store.js";
import useAuthStore from "@/features/auth/store.js";
import { fetchStudentsApi } from "@/features/auth/api.js";
import useModal from "@/hooks/useModal.js";
import { parseZodFieldErrors } from "@/utils/parseZodFieldErrors.js";
import {
  registerStudentSchema,
  enrollStudentSchema,
} from "@/schemas/studentSchemas.js";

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
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const { modal, showModal: openModal, closeModal } = useModal();

  const loadRegisteredStudents = useCallback(async () => {
    if (assessmentId) return;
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
  }, [assessmentId]);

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

  const handleChange = useCallback((e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => (prev[name] ? { ...prev, [name]: "" } : prev));
  }, []);

  const showModal = useCallback(
    (type, title, message, redirect = false) => {
      openModal(type, title, message);

      if (type === "success" && redirect) {
        setTimeout(() => {
          closeModal();
          if (currentUser?.role === "super_admin") {
            router.push("/super-admin/dashboard");
          } else if (currentUser?.role === "admin") {
            router.push("/admin/dashboard");
          } else {
            router.push("/instructor/dashboard");
          }
        }, 1500);
      }
    },
    [openModal, closeModal, currentUser, router]
  );

  const resetForm = useCallback(() => {
    setFormData({
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
    });
    setErrors({});
  }, []);

  const handleRegister = useCallback(
    async (e) => {
      e.preventDefault();
      setErrors({});

      try {
        registerStudentSchema.parse(formData);
      } catch (err) {
        const fieldErrors = parseZodFieldErrors(err);
        if (fieldErrors) {
          setErrors(fieldErrors);
          const firstKey = Object.keys(fieldErrors)[0];
          if (firstKey) {
            document.getElementById(`student-${firstKey}`)?.focus();
          }
          return;
        }
        showModal("error", "Invalid Input", err.message || "Invalid form data");
        return;
      }

      setIsLoading(true);
      try {
        await registerStudent({
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password,
        });
        await loadRegisteredStudents();

        const targetAssId =
          assessmentId || (selectedAssessmentId ? Number(selectedAssessmentId) : null);
        if (targetAssId) {
          await enrollStudent(targetAssId, formData.email.trim());
          await getEnrolledStudents(targetAssId).catch(() => {});
          onStudentAdded?.();
          resetForm();
          showModal("success", "Success", "Student registered and enrolled successfully!");
        } else {
          resetForm();
          showModal("success", "Success", "Student registered successfully!", true);
        }
      } catch (err) {
        const errorMessage =
          err.response?.data?.message || err.message || "Registration failed. Please try again.";
        showModal("error", "Registration Failed", errorMessage);
      } finally {
        setIsLoading(false);
      }
    },
    [formData, assessmentId, selectedAssessmentId, registerStudent, loadRegisteredStudents, enrollStudent, getEnrolledStudents, onStudentAdded, resetForm, showModal]
  );

  const handleEnroll = useCallback(
    async (e) => {
      e.preventDefault();
      setErrors({});

      const targetAssId =
        assessmentId || (selectedAssessmentId ? Number(selectedAssessmentId) : null);
      if (!targetAssId) {
        showModal("error", "Selection Required", "Please select an assessment to enroll the student into.");
        return;
      }

      try {
        enrollStudentSchema.parse({ email: formData.email });
      } catch (err) {
        const fieldErrors = parseZodFieldErrors(err);
        if (fieldErrors?.email) {
          setErrors({ email: fieldErrors.email });
          document.getElementById("enroll-email")?.focus();
          return;
        }
        showModal("error", "Invalid Input", err.message || "Invalid email address");
        return;
      }

      try {
        await enrollStudent(targetAssId, formData.email.trim());
        await Promise.all([
          getEnrolledStudents(targetAssId).catch(() => {}),
          loadRegisteredStudents(),
        ]);
        onStudentAdded?.();
        resetForm();
        showModal("success", "Success", "Student enrolled successfully!");
      } catch (err) {
        const errorMessage =
          err.response?.data?.message || err.message || "Enrollment failed. Please try again.";
        showModal("error", "Enrollment Failed", errorMessage);
      }
    },
    [formData.email, assessmentId, selectedAssessmentId, enrollStudent, getEnrolledStudents, loadRegisteredStudents, onStudentAdded, resetForm, showModal]
  );

  const handleUnenroll = useCallback(
    async (studentId) => {
      if (!activeAssessmentId) return;
      try {
        await unenrollStudent(activeAssessmentId, studentId);
        await getEnrolledStudents(activeAssessmentId).catch(() => {});
      } catch (err) {
        const errorMessage =
          err.response?.data?.message || err.message || "Failed to remove student.";
        showModal("error", "Error", errorMessage);
      }
    },
    [activeAssessmentId, unenrollStudent, getEnrolledStudents, showModal]
  );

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
    currentUser,
    handleChange,
    handleRegister,
    handleEnroll,
    handleUnenroll,
    modal,
    closeModal,
  };
}
