"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CANDIDATES_KEY } from "@/features/assessments/api.js";
import useAssessmentStore from "@/features/assessments/store.js";
import useAuthStore from "@/features/auth/store.js";
import useFormFields from "@/hooks/useFormFields.js";
import { registerStudentSchema } from "@/schemas/studentSchemas.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const FIELD_IDS = {
  name: "student-name",
  email: "student-email",
  password: "student-password",
  confirmPassword: "student-confirmPassword",
};

/**
 * The form that creates a student account. With `assessmentId` the new student is also enrolled
 * there. `onEnrollFailed(email)` runs when the account was created but enrolling failed.
 */
export default function useRegisterStudent({ assessmentId, showModal, onRegistered, onEnrollFailed }) {
  const queryClient = useQueryClient();
  const enrollStudent = useAssessmentStore((state) => state.enrollStudent);
  const registerStudent = useAuthStore((state) => state.registerStudent);
  const [isLoading, setIsLoading] = useState(false);
  const { formData, errors, handleChange, resetForm, validate } = useFormFields(
    { name: "", email: "", password: "", confirmPassword: "" },
    FIELD_IDS
  );

  const enroll = async (email) => {
    try {
      await enrollStudent(assessmentId, email);
      showModal("success", "Success", "Student registered and enrolled successfully!");
    } catch (err) {
      onEnrollFailed?.(email);
      showModal(
        "warning",
        "Registered, Not Enrolled",
        `The account was created, but the student is not in this assessment yet: ${getErrorMessage(err)} Tick the student in the list to try again.`
      );
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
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
    if (assessmentId) await enroll(email);
    else showModal("success", "Success", "Student registered successfully!");
    queryClient.invalidateQueries({ queryKey: [CANDIDATES_KEY] });
    await onRegistered?.();
    setIsLoading(false);
  };

  return { formData, errors, onChange: handleChange, onSubmit: handleSubmit, isLoading };
}
