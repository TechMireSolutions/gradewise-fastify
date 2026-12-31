import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";
import useAuthStore from "@/features/auth/store.js";
import useRecaptchaInit from "./useRecaptchaInit.js";
import useModal from "./useModal.js";
import { getCaptchaToken } from "../config/captcha.js";
import { loginSchema } from "../schemas/authSchemas.js";
import { getPostLoginRoute } from "../utils/redirectByRole.js";
import { saveRememberedAccount } from "@/features/auth/rememberedAccounts.js";
import { getErrorMessage, isEmailNotVerified } from "@/utils/getErrorMessage.js";

export default function useLoginForm() {
  const router = useRouter();
  const { login } = useAuthStore();
  const { modal, showModal, closeModal } = useModal();
  const [loading, setLoading] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);

  useRecaptchaInit();

  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { signInName: "", password: "" },
  });

  const handleLogin = form.handleSubmit(async (data) => {
    setLoading(true);
    setNeedsVerification(false);
    try {
      const captchaToken = await getCaptchaToken("login");
      const user = await login({ ...data, captchaToken });

      if (user.resetId) {
        toast.success("Now choose your own password.");
        router.push(`/reset-password/${user.resetId}`);
        return;
      }

      saveRememberedAccount(user);

      router.push(getPostLoginRoute(user.role));
    } catch (error) {
      setNeedsVerification(isEmailNotVerified(error));
      const errorMessage = getErrorMessage(error, "Login failed. Please try again.");
      showModal("error", "Login Failed", errorMessage);
    } finally {
      setLoading(false);
    }
  });

  return { form, loading, needsVerification, modal, showModal, closeModal, handleLogin };
}
