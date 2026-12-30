"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FaArrowRight, FaCheckCircle, FaEnvelope, FaExclamationCircle } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { btn, card } from "@/lib/ui.js";
import { AuthCardHeader } from "@/components/auth/LoginFormFields.jsx";
import { BackToLoginLink } from "@/components/auth/index.js";
import AuthPageLayout from "@/components/layout/AuthPageLayout.jsx";
import BusyNotice from "@/components/ui/BusyNotice.jsx";
import useAuthStore from "@/features/auth/store.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import ResendVerificationForm from "./components/ResendVerificationForm.jsx";

/** What each verification result says. The API answers 200 even for a link that is not valid. */
const RESULTS = {
  checking: { icon: FaEnvelope, title: "Verifying your email" },
  waiting: {
    icon: FaEnvelope,
    title: "Check your email",
    text: "Open the link we sent you to finish creating your account. If it is not in your inbox, look in your spam folder or ask for a new link.",
  },
  just_verified: { icon: FaCheckCircle, title: "Email verified", text: "Your account is ready. You can sign in now." },
  already_verified: { icon: FaCheckCircle, title: "Already verified", text: "This email was verified before. You can sign in." },
  invalid_token: {
    icon: FaExclamationCircle,
    title: "This link does not work",
    text: "It may have been used already or replaced by a newer email. Try signing in, or ask for a new link.",
  },
  failed: { icon: FaExclamationCircle, title: "Could not verify your email" },
};

export default function VerifyEmail() {
  const token = useSearchParams().get("token");
  const verifyEmail = useAuthStore((state) => state.verifyEmail);
  const [status, setStatus] = useState(token ? "checking" : "waiting");
  const [failure, setFailure] = useState("");

  useEffect(() => {
    if (!token) return;
    verifyEmail(token)
      .then((result) => setStatus(RESULTS[result.status] ? result.status : "invalid_token"))
      .catch((error) => {
        setFailure(getErrorMessage(error));
        setStatus("failed");
      });
  }, [token, verifyEmail]);

  const { icon, title, text } = RESULTS[status];
  const isVerified = status === "just_verified" || status === "already_verified";

  return (
    <AuthPageLayout backLabel="Back to Login" backTo="/login">
      <div className={cn(card, "p-5 sm:p-8 shadow-2xl text-center")}>
        <AuthCardHeader compact icon={icon} title={title} subtitle={text ?? failure} />

        {status === "checking" ? (
          <BusyNotice className="py-6">
            <p role="status">Please wait a moment...</p>
          </BusyNotice>
        ) : isVerified ? (
          <Link href="/login" className={btn.primary}>
            <span>Go to Login</span>
            <FaArrowRight className="rtl:rotate-180" aria-hidden="true" />
          </Link>
        ) : (
          <>
            <ResendVerificationForm />
            <div className="mt-6 border-t border-border pt-6">
              <BackToLoginLink />
            </div>
          </>
        )}
      </div>
    </AuthPageLayout>
  );
}
