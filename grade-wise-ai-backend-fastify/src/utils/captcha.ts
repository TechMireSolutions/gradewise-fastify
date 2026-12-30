import axios from "axios";
import { isDevelopment } from "../config/env.js";
import { AppError } from "./errors.js";

const RECAPTCHA_VERIFY_URL = "https://www.google.com/recaptcha/api/siteverify";

function shouldSkipCaptcha(): boolean {
  return process.env["SKIP_CAPTCHA"] === "true" || isDevelopment();
}

export async function verifyCaptcha(token: string | undefined): Promise<void> {
  if (shouldSkipCaptcha()) return;
  if (!token) {
    throw new AppError("CAPTCHA_REQUIRED", "Please complete the CAPTCHA and try again.", 400);
  }

  const secret = process.env["RECAPTCHA_SECRET_KEY"];
  if (!secret) {
    console.error("[Captcha] RECAPTCHA_SECRET_KEY is not configured; refusing request");
    throw new AppError(
      "CAPTCHA_NOT_CONFIGURED",
      "CAPTCHA verification is not available. Please try again later.",
      503
    );
  }

  let response;
  try {
    response = await axios.post<{ success: boolean; score?: number }>(
      RECAPTCHA_VERIFY_URL,
      null,
      { params: { secret, response: token }, timeout: 8000 }
    );
  } catch {
    throw new AppError(
      "CAPTCHA_UNAVAILABLE",
      "CAPTCHA verification is temporarily unavailable. Please try again.",
      503
    );
  }

  if (!response.data.success) {
    throw new AppError("CAPTCHA_FAILED", "CAPTCHA verification failed. Please try again.", 400);
  }

  // reCAPTCHA v3: reject low-confidence scores
  if (typeof response.data.score === "number" && response.data.score < 0.4) {
    throw new AppError("CAPTCHA_FAILED", "CAPTCHA verification failed. Please try again.", 400);
  }
}
