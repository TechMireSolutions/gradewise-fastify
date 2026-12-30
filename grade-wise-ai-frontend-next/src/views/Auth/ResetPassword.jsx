"use client";

import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { useState } from "react";
import { useRouter } from "next/navigation";
import useAuthStore from "@/features/auth/store.js";
import { IconField, NoticeModal, SubmitButton } from "@/components/ui/index.js";
import { BackToLoginLink } from "@/components/auth/index.js";
import { AuthCardHeader } from "@/components/auth/LoginFormFields.jsx";
import AuthPageLayout from "@/components/layout/AuthPageLayout.jsx";
import useModal from "@/hooks/useModal.js";
import { FaEnvelope, FaPaperPlane, FaLock } from "react-icons/fa";
import { resetPasswordSchema } from "@/schemas/passwordSchemas.js";
import useFormFields from "@/hooks/useFormFields.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

function ResetPassword() {
  const router = useRouter();
  const forgotPassword = useAuthStore((state) => state.forgotPassword);

  const { formData, errors, handleChange, validate } = useFormFields({ email: "" }, { email: "forgot-email" });
  const [loading, setLoading] = useState(false);
  const { modal, showModal, closeModal } = useModal();

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    if (!validate(resetPasswordSchema)) return;

    setLoading(true);

    try {
      await forgotPassword({ email: formData.email });
      showModal(
        "success",
        "Reset Link Sent",
        "If an account with that email exists, a password reset link has been sent. Please check your inbox and spam/junk folder. The link will take you to a page to set a new password."
      );

      setTimeout(() => router.push("/login"), 5000);
    } catch (error) {
      const errorMessage = getErrorMessage(error, "Failed to send reset link.");
      showModal("error", "Request Failed", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthPageLayout backLabel="Back to Login" backTo="/login">
      <div className={cn(card, "p-5 sm:p-8", "shadow-2xl")}>
        <AuthCardHeader
          compact
          icon={FaLock}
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

        {/* Footer */}
        <div className="mt-6 pt-6 border-t border-border space-y-4">
          <div className="text-center">
            <BackToLoginLink />
          </div>

          <div className="bg-input/60 rounded-xl border border-border p-4">
            <p className={cn("text-xs", "text-muted-foreground", "leading-relaxed")}>
              <span className={cn("text-secondary-foreground", "font-medium")}>Note:</span> The reset link will be sent to your email if an account exists. Please check your spam folder if you don&apos;t see it in your inbox.
            </p>
          </div>
        </div>
      </div>

      <NoticeModal modal={modal} onClose={closeModal} />
    </AuthPageLayout>
  );
}

export default ResetPassword;
