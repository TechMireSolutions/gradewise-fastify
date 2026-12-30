"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { clearPartialSession, resumeSession, signInWithGoogle } from "@/features/auth/bootstrap.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

export default function AuthCallbackPage() {
  const router = useRouter();

  useEffect(() => {
    let isCancelled = false;

    const resolveCallback = async () => {
      try {
        const shouldNavigate = () => !isCancelled;
        if (await signInWithGoogle({ mode: "redirect", router })) return;
        if (await resumeSession({ router, shouldNavigate })) return;

        throw new Error("No active Google authentication session found.");
      } catch (err) {
        console.error("Auth callback resolution error:", err);
        await clearPartialSession();
        if (!isCancelled) {
          const message = getErrorMessage(err, "Authentication failed.");
          toast.error(message);
          router.replace(`/login?error=${encodeURIComponent(message)}`);
        }
      }
    };

    resolveCallback();

    return () => {
      isCancelled = true;
    };
  }, [router]);

  return null;
}

