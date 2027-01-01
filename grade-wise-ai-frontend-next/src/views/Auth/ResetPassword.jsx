"use client";

import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { useState } from "react";
import useAuthStore from "@/features/auth/store.js";
import { IconField, NoticeModal, SubmitButton } from "@/components/ui/index.js";
import { BackToLoginLink } from "@/components/auth/index.js";
import { AuthCardHeader } from "@/components/auth/LoginFormFields.jsx";
import AuthPageLayout from "@/components/layout/AuthPageLayout.jsx";
import useModal from "@/hooks/useModal.js";
import { FaEnvelope, FaPaperPlane } from "react-icons/fa";
import { resetPasswordSchema } from "@/schemas/passwordSchemas.js";
import usePublicSettings from "@/hooks/usePublicSettings.js";
import { inWords } from "@/utils/inWords.js";
import useFormFields from "@/hooks/useFormFields.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

function ResetPassword() {
  const { resetLinkHours } = usePublicSettings().times;
  const forgotPassword = useAuthStore((state) => state.forgotPassword);

  const { formData, errors, handleChange, validate } = useFormFields({ email: "" }, { email: "forgot-email" });
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { modal, showModal, closeModal } = useModal();

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (!validate(resetPasswordSchema)) return;

    setLoading(true);

    try {
      await forgotPassword({ email: formData.email });
      setSent(true);
    } catch (error) {
      const errorMessage = getErrorMessage(error, "Failed to send reset link.");
      showModal("error", "Request Failed", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPageLayout backLabel="Back to Login" backTo="/login">
      <div className={cn(card, "p-5 sm:p-8")}>
        <AuthCardHeader
          title="Forgot Password"
          subtitle="Enter your email address and we'll send you a link to reset your password."
        />

        {/* Form */}
        <form onSubmit={handleForgotSubmit} className="space-y-5" noValidate>
          <IconField
            id="forgot-email"
            name="email"
            type="email"
            label="Email Address"
            icon={FaEnvelope}
            value={formData.email}
            onChange={handleChange}
            error={errors.email}
            placeholder="Enter your email"
            required
          />

          <SubmitButton
            loading={loading}
            loadingText="Sending Reset Link..."
            icon={FaPaperPlane}
            className="w-full"
          >
            Send Reset Link
          </SubmitButton>
        </form>

        {sent && (
          <p role="status" className="mt-4 text-sm text-emerald-700 dark:text-emerald-400 text-pretty">
            If an account with that email exists, a reset link is on its way. It works for {inWords(resetLinkHours, "hour")}. Look in your spam folder if you do not see it.
          </p>
        )}

        <p className="mt-6 text-sm text-muted-foreground text-pretty">
          Do you sign in with a name such as CITY-1042? Then ask the owner or an admin of your institute for a new password.
        </p>

        {/* Footer */}
        <div className="mt-6 pt-6 border-t border-border space-y-4">
          <div className="text-center">
            <BackToLoginLink />
          </div>
        </div>
      </div>

      <NoticeModal modal={modal} onClose={closeModal} />
    </AuthPageLayout>
  );
}

export default ResetPassword;
