"use client";

import { useEffect } from "react";
import toast from "react-hot-toast";
import useAuthStore from "@/features/auth/store.js";
import { bootstrapAppData, clearPartialSession } from "@/features/auth/bootstrap.js";
import { googleAuthApi } from "@/features/auth/api.js";
import { auth } from "@/config/firebase.js";
import { getRedirectResult } from "firebase/auth";
import { getDestinationRoute } from "@/utils/redirectByRole.js";
import {
  getRememberedAccounts,
  saveRememberedAccount,
} from "@/features/auth/rememberedAccounts.js";

export default function useGoogleRedirectLogin({
  router,
  showModal,
  setGoogleLoading,
  setRememberedAccounts,
}) {
  useEffect(() => {
    let isMounted = true;

    (async () => {
      try {
        if (!auth) return;
        const result = await getRedirectResult(auth);
        if (!result?.user) return;

        if (isMounted) {
          setGoogleLoading(true);
        }

        const idToken = await result.user.getIdToken();
        const authResponse = await googleAuthApi({ idToken });
        const user = authResponse.data?.user;
        if (!user) throw new Error("Failed to authenticate session with server.");

        if (result?.user?.photoURL && !user.avatar) {
          user.avatar = result.user.photoURL;
        }

        useAuthStore.setState({ user });
        saveRememberedAccount(user);
        if (isMounted) {
          setRememberedAccounts(getRememberedAccounts());
        }

        const destination = getDestinationRoute(user.role);
        if (router?.prefetch) router.prefetch(destination);

        if (isMounted) {
          router.replace(destination);
        }

        bootstrapAppData(user).catch((err) => {
          console.warn("Background data prefetch warning:", err);
        });
      } catch (error) {
        console.error("Google Redirect Bootstrap failed:", error);
        await clearPartialSession();
        if (isMounted) {
          setGoogleLoading(false);
          const errorMessage =
            error.response?.data?.message || error.message || "Google sign-in failed. Please try again.";
          showModal("error", "Google Sign-In Failed", errorMessage);
          toast.error(errorMessage);
        }
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [router, showModal, setGoogleLoading, setRememberedAccounts]);
}
