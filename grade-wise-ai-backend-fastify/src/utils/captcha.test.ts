import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

vi.mock("../modules/config/config-cache.js", () => ({ getConfigs: async () => ({}), invalidateConfigCache: () => {} }));
import axios from "axios";
import { verifyCaptcha } from "./captcha.js";

describe("verifyCaptcha utility", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SKIP_CAPTCHA", "false");
    vi.stubEnv("RECAPTCHA_SECRET_KEY", "test-secret");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("bypasses verification when SKIP_CAPTCHA is explicitly true", async () => {
    vi.stubEnv("SKIP_CAPTCHA", "true");
    const postSpy = vi.spyOn(axios, "post");

    await expect(verifyCaptcha(undefined)).resolves.toBeUndefined();
    expect(postSpy).not.toHaveBeenCalled();
  });

  it("requires a token when CAPTCHA is enforced", async () => {
    const postSpy = vi.spyOn(axios, "post");

    await expect(verifyCaptcha(undefined)).rejects.toThrow("CAPTCHA");
    await expect(verifyCaptcha("")).rejects.toThrow("CAPTCHA");
    expect(postSpy).not.toHaveBeenCalled();
  });

  it("fails closed when the reCAPTCHA secret is not configured", async () => {
    vi.stubEnv("RECAPTCHA_SECRET_KEY", "");
    const postSpy = vi.spyOn(axios, "post");

    await expect(verifyCaptcha("token")).rejects.toThrow("CAPTCHA verification is not available");
    expect(postSpy).not.toHaveBeenCalled();
  });

  it("accepts a successful verification with a sufficient score", async () => {
    const postSpy = vi
      .spyOn(axios, "post")
      .mockResolvedValueOnce({ data: { success: true, score: 0.9 } } as never);

    await expect(verifyCaptcha("token")).resolves.toBeUndefined();
    expect(postSpy).toHaveBeenCalledTimes(1);
  });

  it("rejects a failed verification response", async () => {
    vi.spyOn(axios, "post").mockResolvedValueOnce({
      data: { success: false },
    } as never);

    await expect(verifyCaptcha("token")).rejects.toThrow("CAPTCHA verification failed");
  });

  it("rejects a low-confidence score", async () => {
    vi.spyOn(axios, "post").mockResolvedValueOnce({
      data: { success: true, score: 0.2 },
    } as never);

    await expect(verifyCaptcha("token")).rejects.toThrow("CAPTCHA verification failed");
  });
});
