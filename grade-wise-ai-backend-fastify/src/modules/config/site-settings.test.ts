import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decryptSecret, encryptSecret } from "../../utils/crypto.js";

const mocks = vi.hoisted(() => ({
  configs: {} as Record<string, string>,
  saveConfigs: vi.fn(),
  checkCaptcha: vi.fn(),
  verifyGoogleIdToken: vi.fn(),
  findUserById: vi.fn(),
}));
vi.mock("./config-cache.js", () => ({ getConfigs: async () => mocks.configs }));
vi.mock("./config-store.js", () => ({ saveConfigs: mocks.saveConfigs }));
vi.mock("../../utils/captcha.js", () => ({ checkCaptcha: mocks.checkCaptcha }));
vi.mock("../auth/user-accounts.js", () => ({ findUserById: mocks.findUserById }));
vi.mock("../../utils/crypto.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../utils/crypto.js")>()),
  verifyGoogleIdToken: mocks.verifyGoogleIdToken,
}));

import { ContactSchema, NumbersSchemas } from "./config.schema.js";
import { getSiteSettings, resetSettings, saveGoogle, saveNumbers, saveRecaptcha } from "./site-settings.service.js";
import { getExamSettings, getGoogleProjectId, getLimits, getProtection, getPublicSettings, getRecaptchaSecret, getSiteName } from "./site-settings.js";

beforeEach(() => {
  vi.stubEnv("ENCRYPTION_KEY", "test-key");
  vi.stubEnv("RECAPTCHA_SECRET_KEY", "server-secret");
  vi.stubEnv("FIREBASE_PROJECT_ID", "old-project");
  vi.stubEnv("INVITE_DAILY_LIMIT", "");
  vi.stubEnv("JWT_EXPIRES_IN", "");
  mocks.configs = {};
  for (const mock of [mocks.saveConfigs, mocks.checkCaptcha, mocks.verifyGoogleIdToken, mocks.findUserById]) mock.mockReset();
});
afterEach(() => vi.unstubAllEnvs());

const savedCaptcha = () => ({ RECAPTCHA_SITE_KEY: "site", RECAPTCHA_SECRET_KEY: encryptSecret("saved-secret") });
const savedGoogle = { FIREBASE_API_KEY: "key", FIREBASE_PROJECT_ID: "new-project", FIREBASE_APP_ID: "app" };

describe("reading settings", () => {
  it("uses the default, then the server's value, then the saved one", async () => {
    expect(await getLimits()).toMatchObject({ invitationsPerDay: 400, newStudentsPerDay: 1000, sessionHours: 24, resetLinkHours: 1 });
    vi.stubEnv("INVITE_DAILY_LIMIT", "50");
    vi.stubEnv("JWT_EXPIRES_IN", "15m");
    expect(await getLimits()).toMatchObject({ invitationsPerDay: 50, sessionHours: 0.25 });
    mocks.configs = { INVITE_DAILY_LIMIT: "70", SESSION_HOURS: "8", REMEMBER_DAYS: "9999", RESET_LINK_HOURS: "nonsense" };
    expect(await getLimits()).toMatchObject({ invitationsPerDay: 70, sessionHours: 8, rememberDays: 90, resetLinkHours: 1 });
  });

  it("reads zero and decimals of exam settings, and falls back when a value makes no sense", async () => {
    mocks.configs = { EXAM_WRONG_ANSWER_MARKS: "0.25", EXAM_PASS_PERCENT: "0", EXAM_ATTEMPTS: "1.5", SIGN_UPS_PER_ADDRESS: "60" };
    expect(await getExamSettings()).toMatchObject({ wrongAnswerMarks: 0.25, passPercent: 0, attempts: 1, multipleChoiceSeconds: 60 });
    expect(await getProtection()).toMatchObject({ signUpsPerAddress: 60, triesPerAccount: 10 });
  });

  it("keeps contact details that were saved before there was a site name", async () => {
    mocks.configs = { SUPPORT_EMAIL: "help@school.test", COMPANY_NAME: "School" };
    expect((await getPublicSettings()).contact).toEqual({ supportEmail: "help@school.test", companyName: "School" });
    expect(await getSiteName()).toBe("Gradewise AI");
    mocks.configs["SITE_NAME"] = "City School";
    expect(await getSiteName()).toBe("City School");
  });

  it("uses saved keys only as a complete pair, and the server's when they cannot be read", async () => {
    mocks.configs = savedCaptcha();
    expect(await getRecaptchaSecret()).toBe("saved-secret");
    mocks.configs = { RECAPTCHA_SECRET_KEY: savedCaptcha().RECAPTCHA_SECRET_KEY };
    expect(await getRecaptchaSecret()).toBe("server-secret");

    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.configs = savedCaptcha();
    vi.stubEnv("ENCRYPTION_KEY", "another-key");
    expect(await getRecaptchaSecret()).toBe("server-secret");
    // The browser must then use the site key that belongs to the server's secret.
    expect((await getPublicSettings()).recaptchaSiteKey).toBeNull();
  });

  it("never sends a secret", async () => {
    mocks.configs = { ...savedCaptcha(), ...savedGoogle, EMAIL_USER: "mail@gmail.com", EMAIL_PASS: "mail-secret", TEXT_GEMINI_KEYS: "ai-secret" };
    const sent = JSON.stringify([await getPublicSettings(), await getSiteSettings()]);
    expect(sent).not.toMatch(/secret|enc:|mail@/i);
    expect((await getPublicSettings()).google).toMatchObject({ projectId: "new-project", authDomain: "new-project.firebaseapp.com" });
    expect(await getGoogleProjectId()).toBe("new-project");
  });
});

describe("saving settings", () => {
  it("keeps every limit within safe bounds", async () => {
    const limits = await getLimits();
    expect(NumbersSchemas.limits.safeParse(limits).success).toBe(true);
    for (const wrong of [{ sessionHours: 169 }, { resetLinkHours: 0 }, { invitationsPerDay: 1.5 }, { rememberDays: 91 }]) {
      expect(NumbersSchemas.limits.safeParse({ ...limits, ...wrong }).success).toBe(false);
    }
    await saveNumbers("limits", { ...limits, sessionHours: 8 }, 4);
    expect(mocks.saveConfigs.mock.calls[0]?.[0]).toContainEqual({ key: "SESSION_HOURS", value: "8" });
  });

  it("keeps the exam settings usable", async () => {
    const exams = await getExamSettings();
    const isAccepted = (change: object) => NumbersSchemas.exams.safeParse({ ...exams, ...change }).success;
    expect(isAccepted({})).toBe(true);
    expect(isAccepted({ wrongAnswerMarks: 0.25, passPercent: 0 })).toBe(true);
    for (const wrong of [{ wrongAnswerMarks: 1.5 }, { matchingMarks: 1.234 }, { trueFalseSeconds: 10 }, { attempts: 0 }]) {
      expect(isAccepted(wrong)).toBe(false);
    }
  });

  it("takes only a site name that is safe in an email header", () => {
    const isAccepted = (siteName: string) =>
      ContactSchema.safeParse({ siteName, supportEmail: "help@school.test", companyName: "School" }).success;
    for (const name of ["City School", "St. Mary's Exams", "مدرسہ 1"]) expect(isAccepted(name)).toBe(true);
    for (const name of ["A", "<b>School</b>", "School\nBcc: x", "School@evil.com"]) expect(isAccepted(name)).toBe(false);
  });

  const captcha = { siteKey: "new-site", secretKey: "new-secret", token: "token" };

  it.each([
    [{ success: false, score: 0.1 }, /did not accept/],
    [{ success: true }, /not for reCAPTCHA v3/],
  ])("saves no reCAPTCHA keys that answer %j", async (answer, message) => {
    mocks.checkCaptcha.mockResolvedValue(answer);
    await expect(saveRecaptcha(captcha, 4)).rejects.toThrow(message);
    expect(mocks.saveConfigs).not.toHaveBeenCalled();
  });

  it("saves a working pair together, with the secret encrypted", async () => {
    mocks.checkCaptcha.mockResolvedValue({ success: true, score: 0.9 });
    await saveRecaptcha(captcha, 4);
    const [[site, secret], , activity] = mocks.saveConfigs.mock.calls[0]!;
    expect(site).toEqual({ key: "RECAPTCHA_SITE_KEY", value: "new-site" });
    expect(secret.value).toMatch(/^enc:/);
    expect(decryptSecret(secret.value)).toBe("new-secret");
    expect(activity).toEqual({ action: "settings_saved", details: { group: "recaptcha" } });
  });
});

describe("changing the Google project", () => {
  const input = { apiKey: "key", projectId: "new-project", appId: "app", idToken: "token" };
  const owner = { id: 4, email: "owner@example.com", password: null };
  /** Runs what is saved alongside, and returns the changes it made to accounts. */
  const accountChanges = async () => {
    const changes: unknown[] = [];
    const trx = { update: () => ({ set: (values: unknown) => ({ where: async () => void changes.push(values) }) }) };
    await mocks.saveConfigs.mock.calls[0]?.[3]?.(trx);
    return changes;
  };

  it("unlinks everyone and links the super admin who uses Google again", async () => {
    mocks.findUserById.mockResolvedValue(owner);
    mocks.verifyGoogleIdToken.mockResolvedValue({ uid: "new-uid", email: "Owner@example.com" });
    await saveGoogle(input, 4);
    expect(mocks.verifyGoogleIdToken).toHaveBeenCalledWith("token", "new-project");
    expect(await accountChanges()).toMatchObject([{ uid: null }, { uid: "new-uid" }]);
  });

  it("leaves accounts alone when only the keys of the same project change", async () => {
    vi.stubEnv("FIREBASE_PROJECT_ID", "new-project");
    mocks.findUserById.mockResolvedValue(owner);
    mocks.verifyGoogleIdToken.mockResolvedValue({ uid: "uid", email: "owner@example.com" });
    await saveGoogle(input, 4);
    expect(await accountChanges()).toEqual([]);
  });

  it("saves nothing without a sign-in through the new project, or with another person's", async () => {
    mocks.findUserById.mockResolvedValue(owner);
    mocks.verifyGoogleIdToken.mockRejectedValueOnce(new Error("INVALID_GOOGLE_TOKEN"));
    await expect(saveGoogle(input, 4)).rejects.toThrow("did not come from this Firebase project");
    mocks.verifyGoogleIdToken.mockResolvedValue({ uid: "x", email: "else@example.com" });
    await expect(saveGoogle(input, 4)).rejects.toThrow("your own Google account");
    expect(mocks.saveConfigs).not.toHaveBeenCalled();
  });

  it("unlinks again on the way back, unless that would lock the super admin out", async () => {
    mocks.configs = savedGoogle;
    mocks.findUserById.mockResolvedValue(owner);
    await resetSettings("google", 4);
    expect(await accountChanges()).toMatchObject([{ uid: null }]);

    vi.stubEnv("FIREBASE_PROJECT_ID", "");
    await expect(resetSettings("google", 4)).rejects.toThrow("Set a password first");
    await expect(resetSettings("google", 4, true)).resolves.toBeUndefined();
  });
});
