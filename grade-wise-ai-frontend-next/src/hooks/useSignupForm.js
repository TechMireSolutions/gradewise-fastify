"use client";

import { useState, useEffect, useCallback } from "react";
import toast from "react-hot-toast";
import { getPostLoginRoute } from "@/utils/redirectByRole.js";
import { useRouter } from "next/navigation";
import useAuthStore from "@/features/auth/store.js";
import useModal from "@/hooks/useModal.js";
import { getCaptchaToken } from "@/config/captcha.js";
import { signInWithGoogle } from "@/features/auth/bootstrap.js";
import useRecaptchaInit from "@/hooks/useRecaptchaInit.js";
import { signupSchema } from "@/schemas/authSchemas.js";
import useFormFields from "@/hooks/useFormFields.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const FIELD_IDS = { email: "signup-email", password: "signup-password" };

export default function useSignupForm() {
  const router = useRouter();
  const signup = useAuthStore((state) => state.signup);

  const { formData, errors, handleChange, resetForm, validate } = useFormFields(
    { name: "", email: "", password: "" },
    FIELD_IDS
  );
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const { modal, showModal, closeModal } = useModal();

  useRecaptchaInit();

  const showGoogleError = useCallback(
    (error) => {
      showModal("error", "Google Signup Failed", getErrorMessage(error, "Google signup failed. Please try again."));
    },
    [showModal]
  );

  useEffect(() => {
    let isMounted = true;

    (async () => {
      try {
        await signInWithGoogle({ mode: "redirect", router, shouldNavigate: () => isMounted });
      } catch (error) {
        if (isMounted) showGoogleError(error);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [router, showGoogleError]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate(signupSchema)) return;

    setLoading(true);
    try {
      const captchaToken = await getCaptchaToken("signup");
      const response = await signup({ ...formData, captchaToken });
      resetForm();
      toast.success(response.message);
      router.push(response.emailVerificationRequired ? "/verify-email" : getPostLoginRoute("student"));
    } catch (error) {
      showModal("error", "Registration Failed", getErrorMessage(error, "Registration failed. Please try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    setGoogleLoading(true);
    try {
      await getCaptchaToken("google_signup");
      await signInWithGoogle({ router });
    } catch (error) {
      showGoogleError(error);
      setGoogleLoading(false);
    }
  };

  return {
    formData,
    errors,
    loading,
    googleLoading,
    handleChange,
    handleSubmit,
    handleGoogleSignup,
    modal,
    closeModal,
  };
}
