import { cn } from "@/lib/cn.js";
import { card, focusRing } from "@/lib/ui.js";
import { useEffect, useState } from "react";
import LegalNotice from "@/components/auth/LegalNotice.jsx";
import Link from "next/link";
import { useRouter } from "next/navigation";
import useAuthStore from "@/features/auth/store.js";
import NoticeModal from "@/components/ui/NoticeModal.jsx";
import AuthPageLayout from "@/components/layout/AuthPageLayout.jsx";
import useLoginForm from "@/hooks/useLoginForm.js";
import LoginFormFields, { LoginSubmitButton, AuthCardHeader } from "@/components/auth/LoginFormFields.jsx";
import { FaSignInAlt, FaUserCircle } from "react-icons/fa";
import toast from "react-hot-toast";
import { clearPartialSession, signInWithGoogle } from "@/features/auth/bootstrap.js";
import { forgetAccountApi, rememberedLoginApi } from "@/features/auth/api.js";
import { googleProvider } from "@/config/firebase.js";
import { getPostLoginRoute } from "@/utils/redirectByRole.js";
import RememberedAccountCard from "@/components/auth/RememberedAccountCard.jsx";
import { GoogleAuthButton, AuthDivider } from "@/components/auth/index.js";
import {
  getRememberedAccounts,
  saveRememberedAccount,
  removeRememberedAccount,
} from "@/features/auth/rememberedAccounts.js";
import useGoogleRedirectLogin from "./hooks/useGoogleRedirectLogin.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

function Login() {
  const router = useRouter();
  const { form, loading, needsVerification, modal, showModal, closeModal, handleLogin } = useLoginForm();
  const { register, formState: { errors } } = form;
  const [googleLoading, setGoogleLoading] = useState(false);
  const [rememberedAccounts, setRememberedAccounts] = useState([]);

  useEffect(() => {
    setRememberedAccounts(getRememberedAccounts());
  }, []);

  useGoogleRedirectLogin({ router, showModal, setGoogleLoading });

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);

    try {
      if (googleProvider) {
        googleProvider.setCustomParameters({ prompt: "select_account" });
      }

      await signInWithGoogle({ router });
    } catch (error) {
      console.error("Google Auth Bootstrap failed:", error);
      await clearPartialSession();
      setGoogleLoading(false);
      const errorMessage =
        error.code === "auth/popup-closed-by-user"
          ? "Google sign-in was cancelled."
          : getErrorMessage(error, "Failed to sign in with Google. Please try again.");
      showModal("error", "Google Sign-In Failed", errorMessage);
      toast.error(errorMessage);
    }
  };

  const [accountSigningIn, setAccountSigningIn] = useState(false);

  const handleSelectAccount = async (account) => {
    if (accountSigningIn) return;
    setAccountSigningIn(true);

    try {
      // The backend only opens a session if this browser holds the httpOnly
      // remember cookie issued when the account last signed in.
      const res = await rememberedLoginApi(account.id);
      const user = res.data?.user;
      if (!user) throw new Error("Failed to open your session. Please sign in again.");

      useAuthStore.setState({ user });
      saveRememberedAccount({ ...user, avatar: account.avatar });

      const destination = getPostLoginRoute(user.role);
      if (router?.prefetch) {
        router.prefetch(destination);
      }
      router.replace(destination);
    } catch (error) {
      setRememberedAccounts(removeRememberedAccount(account.email));
      const errorMessage =
        error.response?.status === 401
          ? "This saved sign-in has expired. Please sign in again."
          : getErrorMessage(error, "Failed to sign in. Please try again.");
      toast.error(errorMessage);
    } finally {
      setAccountSigningIn(false);
    }
  };

  const handleRemoveAccount = (email) => {
    const account = rememberedAccounts.find(
      (item) => item.email.toLowerCase() === email.toLowerCase()
    );
    if (account?.id) {
      forgetAccountApi(account.id).catch(() => {});
    }
    setRememberedAccounts(removeRememberedAccount(email));
  };

  return (
    <AuthPageLayout backLabel="Back to Home">
      <div className={cn(card, "p-5 sm:p-8", "shadow-2xl")}>
        <AuthCardHeader
          icon={FaUserCircle}
          title="Welcome Back"
          subtitle="Sign in to your Gradewise AI account"
        />

        {rememberedAccounts.length > 0 ? (
          <div className="mb-6 space-y-2.5">
            {rememberedAccounts.map((account) => (
              <RememberedAccountCard
                key={account.email}
                account={account}
                onSelect={handleSelectAccount}
                onRemove={handleRemoveAccount}
                disabled={googleLoading || loading || accountSigningIn}
              />
            ))}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading || loading || accountSigningIn}
              className={cn(
                "w-full min-h-11 inline-flex items-center justify-center rounded-xl text-xs font-medium text-muted-foreground hover:text-indigo-700 dark:hover:text-indigo-400 py-2 transition-colors cursor-pointer disabled:opacity-50",
                focusRing
              )}
            >
              Use another account
            </button>
          </div>
        ) : (
          <GoogleAuthButton
            onClick={handleGoogleLogin}
            loading={googleLoading}
            disabled={loading}
            className="mb-6"
          />
        )}

        <AuthDivider />

        <form onSubmit={handleLogin} className="space-y-5">
          <LoginFormFields register={register} errors={errors} />
          <LoginSubmitButton loading={loading} disabled={googleLoading} label="Sign In" icon={FaSignInAlt} />
        </form>

        {needsVerification && (
          <p className="mt-4 text-center text-sm">
            <Link
              href="/verify-email"
              className={cn("inline-flex min-h-11 items-center rounded-lg px-2 font-medium text-teal-700 underline dark:text-teal-400", focusRing)}
            >
              Send me a new verification email
            </Link>
          </p>
        )}

        <div className="mt-6 space-y-4">
          <div className="text-center">
            <p className={cn("text-sm", "text-muted-foreground")}>
              Don&apos;t have an account?{" "}
              <Link href="/signup" className="text-teal-700 hover:text-teal-600 dark:text-teal-400 dark:hover:text-teal-300 font-medium transition-colors duration-150 cursor-pointer">
                Create one here
              </Link>
            </p>
          </div>
          <div className="text-center pt-4 border-t border-border">
            <Link
              href="/forgot-password"
              className={cn(
                "inline-flex min-h-11 items-center px-2 rounded-lg text-teal-700 hover:text-teal-600 dark:text-teal-400 dark:hover:text-teal-300 font-medium text-sm transition-colors duration-150 cursor-pointer",
                focusRing
              )}
            >
              Forgot your password?
            </Link>
          </div>
          <LegalNotice action="signing in" />
        </div>
      </div>

      <NoticeModal modal={modal} onClose={closeModal} />
    </AuthPageLayout>
  );
}

export default Login;
