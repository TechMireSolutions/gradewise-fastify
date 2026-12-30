"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { useRouter, useParams } from "next/navigation";
import useAuthStore from "@/features/auth/store.js";
import useModal from "@/hooks/useModal.js";
import { setNewPasswordSchema } from "@/schemas/passwordSchemas.js";
import useFormFields from "@/hooks/useFormFields.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

export default function useSetNewPassword() {
  const router = useRouter();
  const { resetId } = useParams();
  const changePassword = useAuthStore((state) => state.changePassword);

  const { formData, errors, handleChange, validate } = useFormFields({
    newPassword: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const { modal, showModal, closeModal } = useModal();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate(setNewPasswordSchema)) return;

    setLoading(true);

    try {
      await changePassword({ newPassword: formData.newPassword, resetId });
      toast.success("Password changed. You can sign in with it now.");
      router.push("/login");
    } catch (error) {
      console.error("Password reset error:", error);
      showModal(
        "error",
        "Reset Failed",
        getErrorMessage(error, "Failed to reset password. The link may be invalid or expired. Please request a new reset link.")
      );
    } finally {
      setLoading(false);
    }
  };

  return {
    formData,
    errors,
    loading,
    modal,
    closeModal,
    handleChange,
    handleSubmit,
  };
}
