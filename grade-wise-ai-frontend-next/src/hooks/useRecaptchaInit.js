import { useEffect } from "react";
import { loadRecaptcha } from "@/config/captcha.js";

export default function useRecaptchaInit() {
  useEffect(() => {
    loadRecaptcha();
  }, []);
}
