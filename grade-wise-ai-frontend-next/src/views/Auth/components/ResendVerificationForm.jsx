"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { FaEnvelope, FaPaperPlane } from "react-icons/fa";
import { IconField, SubmitButton } from "@/components/ui/index.js";
import { resendVerificationApi } from "@/features/auth/api.js";
import useFormFields from "@/hooks/useFormFields.js";
import { resetPasswordSchema } from "@/schemas/passwordSchemas.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** Asks for a new verification email. The answer never says whether the account exists. */
export default function ResendVerificationForm() {
  const { formData, errors, handleChange, validate } = useFormFields({ email: "" }, { email: "resend-email" });
  const [sentMessage, setSentMessage] = useState("");
  const resend = useMutation({
    mutationFn: () => resendVerificationApi({ email: formData.email.trim() }),
    onSuccess: (response) => setSentMessage(response.data.message),
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    setSentMessage("");
    if (validate(resetPasswordSchema)) resend.mutate();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-start" noValidate>
      <IconField
        id="resend-email"
        name="email"
        type="email"
        label="Email Address"
        icon={FaEnvelope}
        autoComplete="email"
        value={formData.email}
        onChange={handleChange}
        error={errors.email}
        placeholder="The email you signed up with"
        required
      />
      <SubmitButton loading={resend.isPending} loadingText="Sending..." icon={FaPaperPlane} className="w-full">
        Send a new link
      </SubmitButton>
      <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">
        {sentMessage}
      </p>
      {resend.isError && (
        <p role="alert" className="text-sm text-red-700 dark:text-red-400">
          {getErrorMessage(resend.error, "The email could not be requested. Please try again.")}
        </p>
      )}
    </form>
  );
}
