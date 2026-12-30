"use client";

import { useEffect } from "react";
import toast from "react-hot-toast";
import { clearPartialSession, signInWithGoogle } from "@/features/auth/bootstrap.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

/** Finishes a Google sign-in when the browser returns to this page from Google. */
export default function useGoogleRedirectLogin({ router, showModal, setGoogleLoading }) {
  useEffect(() => {
    let isMounted = true;

    (async () => {
      try {
        await signInWithGoogle({
          mode: "redirect",
          router,
          onAccountReceived: () => {
            if (isMounted) setGoogleLoading(true);
          },
          shouldNavigate: () => isMounted,
        });
      } catch (error) {
        console.error("Google redirect sign-in failed:", error);
        await clearPartialSession();
        if (isMounted) {
          setGoogleLoading(false);
          const errorMessage = getErrorMessage(error, "Google sign-in failed. Please try again.");
          showModal("error", "Google Sign-In Failed", errorMessage);
          toast.error(errorMessage);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [router, showModal, setGoogleLoading]);
}
