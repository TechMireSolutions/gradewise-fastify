import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import useAuthStore from "@/features/auth/store.js";
import useRecaptchaInit from "./useRecaptchaInit.js";
import useModal from "./useModal.js";
import { getCaptchaToken } from "../config/captcha.js";
import { loginSchema } from "../schemas/authSchemas.js";
import { getPostLoginRoute } from "../utils/redirectByRole.js";
import { saveRememberedAccount } from "@/features/auth/rememberedAccounts.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const REDIRECT_DELAY_MS = 1500;

export default function useLoginForm() {
  const router = useRouter();
  const { login } = useAuthStore();
  const { modal, showModal, closeModal } = useModal();
  const [loading, setLoading] = useState(false);

  useRecaptchaInit();

  const form = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const handleLogin = form.handleSubmit(async (data) => {
    setLoading(true);
    try {
      const captchaToken = await getCaptchaToken("login");
      const user = await login({ ...data, captchaToken });

      saveRememberedAccount(user);

      showModal("success", "Login Successful!", `Welcome back, ${user.name}!`);
      const destination = getPostLoginRoute(user.role);
      setTimeout(() => router.push(destination), REDIRECT_DELAY_MS);
    } catch (error) {
      const errorMessage = getErrorMessage(error, "Login failed. Please try again.");
      showModal("error", "Login Failed", errorMessage);
    } finally {
      setLoading(false);
    }
  });

  return { form, loading, modal, showModal, closeModal, handleLogin };
}
