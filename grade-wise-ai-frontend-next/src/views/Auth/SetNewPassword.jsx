"use client";

import { cn } from "@/lib/cn.js";
import { card } from "@/lib/ui.js";
import { Modal } from "@/components/ui/index.js";
import AuthPageLayout from "@/components/layout/AuthPageLayout.jsx";
import SetNewPasswordHeader from "./components/SetNewPasswordHeader.jsx";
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
    isPasswordsMatching,
    isPasswordsMismatched,
  } = useSetNewPassword();

  return (
    <AuthPageLayout backLabel="Back to Login" backTo="/login">
      <div className={cn(card, "p-5 sm:p-8", "shadow-2xl")}>
        <SetNewPasswordHeader />
        <SetNewPasswordForm
          formData={formData}
          errors={errors}
          loading={loading}
          isPasswordsMatching={isPasswordsMatching}
          isPasswordsMismatched={isPasswordsMismatched}
          handleChange={handleChange}
          handleSubmit={handleSubmit}
        />
        <SetNewPasswordFooter />
      </div>

      <Modal isOpen={modal.isOpen} onClose={closeModal} type={modal.type} title={modal.title}>
        {modal.message}
      </Modal>
    </AuthPageLayout>
  );
}

export default SetNewPassword;
