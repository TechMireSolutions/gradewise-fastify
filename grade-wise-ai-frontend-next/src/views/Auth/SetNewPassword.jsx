"use client";

import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { NoticeModal } from "@/components/ui/index.js";
import AuthPageLayout from "@/components/layout/AuthPageLayout.jsx";
import { AuthCardHeader } from "@/components/auth/LoginFormFields.jsx";
import { FaKey } from "react-icons/fa";
import SetNewPasswordForm from "./components/SetNewPasswordForm.jsx";
import SetNewPasswordFooter from "./components/SetNewPasswordFooter.jsx";
import useSetNewPassword from "./hooks/useSetNewPassword.js";

function SetNewPassword() {
  const {
    formData,
    errors,
    loading,
    modal,
    closeModal,
    handleChange,
    handleSubmit,
  } = useSetNewPassword();

  return (
    <AuthPageLayout backLabel="Back to Login" backTo="/login">
      <div className={cn(card, "p-5 sm:p-8", "shadow-2xl")}>
        <AuthCardHeader
          compact
          icon={FaKey}
          title="Set New Password"
          subtitle="Choose the password you will sign in with from now on"
        />
        <SetNewPasswordForm
          formData={formData}
          errors={errors}
          loading={loading}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
        />
        <SetNewPasswordFooter />
      </div>

      <NoticeModal modal={modal} onClose={closeModal} />
    </AuthPageLayout>
  );
}

export default SetNewPassword;
