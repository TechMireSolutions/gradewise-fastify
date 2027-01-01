/** The settings the super admin changes in the dashboard. A saved one wins over the server's environment. */
import { decryptSecret } from "../../utils/crypto.js";
import { errorMessage } from "../../utils/errors.js";
import { getConfigs } from "./config-cache.js";

// ─── Limits and times ─────────────────────────────────────────────────────────

/** Hours in a duration such as "24h" or "15m", the form of JWT_EXPIRES_IN. */
function hoursIn(duration: string | undefined): number | undefined {
  const [, amount, unit] = /^(\d+)\s*([smhd])$/.exec(duration?.trim() ?? "") ?? [];
  const perHour = { s: 3600, m: 60, h: 1, d: 1 / 24 }[unit ?? ""];
  return amount && perHour ? Number(amount) / perHour : undefined;
}

const positiveInteger = (value: string | undefined): number | undefined => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : undefined;
};

/** The one list of limits: their row in `system_configs`, what may be chosen, and what counts without a choice. */
export const LIMITS = {
  invitationsPerDay: { key: "INVITE_DAILY_LIMIT", min: 1, max: 2000, default: 400, fromServer: () => positiveInteger(process.env["INVITE_DAILY_LIMIT"]) },
  newStudentsPerDay: { key: "STUDENT_DAILY_LIMIT", min: 1, max: 10_000, default: 1000 },
  sessionHours: { key: "SESSION_HOURS", min: 1, max: 168, default: 24, fromServer: () => hoursIn(process.env["JWT_EXPIRES_IN"]) },
  rememberDays: { key: "REMEMBER_DAYS", min: 1, max: 90, default: 30 },
  temporaryPasswordDays: { key: "TEMPORARY_PASSWORD_DAYS", min: 1, max: 90, default: 30 },
  invitationDays: { key: "INVITATION_DAYS", min: 1, max: 30, default: 7 },
  resetLinkHours: { key: "RESET_LINK_HOURS", min: 1, max: 24, default: 1 },
} satisfies Record<string, { key: string; min: number; max: number; default: number; fromServer?: () => number | undefined }>;

export type LimitName = keyof typeof LIMITS;
export type Limits = Record<LimitName, number>;
export const LIMIT_NAMES = Object.keys(LIMITS) as LimitName[];

// ─── Groups ───────────────────────────────────────────────────────────────────

export const CONTACT_KEYS = { supportEmail: "SUPPORT_EMAIL", companyName: "COMPANY_NAME" } as const;
export const RECAPTCHA_KEYS = { siteKey: "RECAPTCHA_SITE_KEY", secretKey: "RECAPTCHA_SECRET_KEY" } as const;
export const GOOGLE_KEYS = { apiKey: "FIREBASE_API_KEY", projectId: "FIREBASE_PROJECT_ID", appId: "FIREBASE_APP_ID" } as const;

export const SETTING_GROUPS = {
  limits: LIMIT_NAMES.map((name) => LIMITS[name].key),
  contact: Object.values(CONTACT_KEYS),
  recaptcha: Object.values(RECAPTCHA_KEYS),
  google: Object.values(GOOGLE_KEYS),
} satisfies Record<string, string[]>;
export type SettingGroup = keyof typeof SETTING_GROUPS;

/** The saved values of a group, or null unless all are saved: half a pair of keys is useless. */
function readGroup<Name extends string>(configs: Record<string, string>, keys: Record<Name, string>): Record<Name, string> | null {
  const names = Object.keys(keys) as Name[];
  if (!names.every((name) => configs[keys[name]])) return null;
  return Object.fromEntries(names.map((name) => [name, configs[keys[name]]])) as Record<Name, string>;
}

function readRecaptcha(configs: Record<string, string>) {
  const saved = readGroup(configs, RECAPTCHA_KEYS);
  if (saved) {
    try {
      return { siteKey: saved.siteKey, secretKey: decryptSecret(saved.secretKey), isSaved: true };
    } catch (err) {
      console.error("[Captcha] The saved secret key cannot be read:", errorMessage(err));
    }
  }
  // The site key that belongs to the server's secret is part of the web app's build.
  return { siteKey: null, secretKey: process.env["RECAPTCHA_SECRET_KEY"] || null, isSaved: false };
}

function readLimit(configs: Record<string, string>, name: LimitName): number {
  const limit: { key: string; min: number; max: number; default: number; fromServer?: () => number | undefined } = LIMITS[name];
  const saved = positiveInteger(configs[limit.key]);
  if (saved !== undefined) return Math.min(Math.max(saved, limit.min), limit.max);
  return limit.fromServer?.() ?? limit.default;
}

export const getLimitsFrom = (configs: Record<string, string>): Limits =>
  Object.fromEntries(LIMIT_NAMES.map((name) => [name, readLimit(configs, name)])) as Limits;

export const getLimits = async (): Promise<Limits> => getLimitsFrom(await getConfigs());

export const getRecaptchaSecret = async (): Promise<string | null> => readRecaptcha(await getConfigs()).secretKey;

/** The Firebase project whose Google sign-ins are accepted. */
export async function getGoogleProjectId(): Promise<string | null> {
  return readGroup(await getConfigs(), GOOGLE_KEYS)?.projectId ?? serverGoogleProjectId();
}

export const serverGoogleProjectId = (): string | null => process.env["FIREBASE_PROJECT_ID"] || null;

/**
 * What every visitor's browser needs. Null where nothing is saved: the web app then uses the values
 * it was built with. Never add a secret.
 */
export async function getPublicSettings() {
  const configs = await getConfigs();
  const google = readGroup(configs, GOOGLE_KEYS);
  const { sessionHours, rememberDays, temporaryPasswordDays, invitationDays, resetLinkHours } = getLimitsFrom(configs);
  return {
    times: { sessionHours, rememberDays, temporaryPasswordDays, invitationDays, resetLinkHours },
    contact: readGroup(configs, CONTACT_KEYS),
    recaptchaSiteKey: readRecaptcha(configs).siteKey,
    // Always the project's own sign-in domain: the one under our address belongs to the project of the build.
    google: google && { ...google, authDomain: `${google.projectId}.firebaseapp.com` },
  };
}
