import axios from "axios";
import { isDevelopment } from "../config/env.js";
import { getProtection, getRecaptchaSecret } from "../modules/config/site-settings.js";
import { AppError } from "./errors.js";

const RECAPTCHA_VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";

function shouldSkipCaptcha(): boolean {
  return process.env["SKIP_CAPTCHA"] === "true" || isDevelopment();
}

/** Asks Google about a token. reCAPTCHA v3 gives a score: a low one is probably a robot. `score` is missing for keys that are not v3. */
export async function checkCaptcha(token: string, secret: string): Promise<{ success: boolean; score?: number }> {
  const { captchaPercent } = await getProtection();
  try {
    const { data } = await axios.post<{ success: boolean; score?: number }>(
      RECAPTCHA_VERIFY_URL,
      null,
      { params: { secret, response: token }, timeout: 8000 }
    );
    return { success: data.success && (data.score ?? 1) * 100 >= captchaPercent, score: data.score };
  } catch {
    throw new AppError(
      "CAPTCHA_UNAVAILABLE",
      "CAPTCHA verification is temporarily unavailable. Please try again.",
      503
    );
  }
}

export async function verifyCaptcha(token: string | undefined): Promise<void> {
  if (shouldSkipCaptcha()) return;
  if (!token) {
    throw new AppError("CAPTCHA_REQUIRED", "Please complete the CAPTCHA and try again.", 400);
  }

  const secret = await getRecaptchaSecret();
  if (!secret) {
    console.error("[Captcha] No secret key is configured; refusing request");
    throw new AppError(
      "CAPTCHA_NOT_CONFIGURED",
      "CAPTCHA verification is not available. Please try again later.",
      503
    );
  }

  const { success } = await checkCaptcha(token, secret);
  if (!success) throw new AppError("CAPTCHA_FAILED", "CAPTCHA verification failed. Please try again.", 400);
}
