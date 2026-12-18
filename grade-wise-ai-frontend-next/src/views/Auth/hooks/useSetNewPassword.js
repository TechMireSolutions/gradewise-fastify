"use client";

import { useState } from "react";
import { useRouter, useParams } from "next/navigation";
import useAuthStore from "@/features/auth/store.js";
import useModal from "@/hooks/useModal.js";
import { setNewPasswordSchema } from "@/schemas/passwordSchemas.js";
import { parseZodFieldErrors } from "@/utils/parseZodFieldErrors.js";

export default function useSetNewPassword() {
  const router = useRouter();
  const { resetId } = useParams();
  const changePassword = useAuthStore((state) => state.changePassword);

  const [formData, setFormData] = useState({
    newPassword: "",
    confirmPassword: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const { modal, showModal, closeModal } = useModal();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prevErrors) => ({ ...prevErrors, [name]: undefined }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});

    try {
      setNewPasswordSchema.parse(formData);
    } catch (error) {
      const fieldErrors = parseZodFieldErrors(error);
      if (fieldErrors) {
        setErrors(fieldErrors);
        const firstKey = Object.keys(fieldErrors)[0];
        if (firstKey) {
          document.getElementById(firstKey)?.focus();
        }
        return;
      }
    }

    setLoading(true);

    try {
      await changePassword({ newPassword: formData.newPassword, resetId });
      showModal(
        "success",
        "Password Reset",
        "Your password has been successfully reset. You can now log in with your new password."
      );
      setTimeout(() => router.push("/login"), 3000);
    } catch (error) {
      console.error("Password reset error:", error);
      showModal(
        "error",
        "Reset Failed",
        error.response?.data?.message || "Failed to reset password. The link may be invalid or expired. Please request a new reset link."
      );
    } finally {
      setLoading(false);
    }
  };

  const isPasswordsMatching =
    formData.confirmPassword && formData.newPassword === formData.confirmPassword;
  const isPasswordsMismatched =
    formData.confirmPassword && formData.newPassword !== formData.confirmPassword;

  return {
    formData,
    errors,
    loading,
    modal,
    closeModal,
    handleChange,
    handleSubmit,
    isPasswordsMatching,
    isPasswordsMismatched,
  };
}
