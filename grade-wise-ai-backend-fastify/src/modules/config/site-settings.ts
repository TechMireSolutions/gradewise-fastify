/** The settings the super admin changes in the dashboard. A saved one wins over the server's environment. */
import { decryptSecret } from "../../utils/crypto.js";
import { errorMessage } from "../../utils/errors.js";
import { maxSecondsOf, QUESTION_TYPES, type QuestionType } from "../assessments/question-types/index.js";
import { getConfigs } from "./config-cache.js";

// ─── Numbers ──────────────────────────────────────────────────────────────────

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

interface NumberSetting {
  /** Its row in `system_configs`. */
  key: string;
  min: number;
  max: number;
  /** Counts when neither the dashboard nor the server has a value. */
  default: number;
  /** Marks may have two decimals. Everything else is whole. */
  decimals?: 2;
  fromServer?: () => number | undefined;
}

const seconds = (key: string, usual: number, max: number): NumberSetting => ({ key, min: 30, max, default: usual });
const marks = (key: string, usual: number): NumberSetting => ({ key, min: 0.25, max: 100, default: usual, decimals: 2 });

type QuestionTypeNumber = {
  [Type in QuestionType]: `${(typeof QUESTION_TYPES)[Type]["settingsName"]}${"Seconds" | "Marks"}`;
}[QuestionType];

/** The time and marks of every question type, such as "trueFalseSeconds", saved as EXAM_TRUE_FALSE_SECONDS. */
function questionTypeNumbers(): Record<QuestionTypeNumber, NumberSetting> {
  const numbers = Object.entries(QUESTION_TYPES).flatMap(([type, { settingsName, defaults }]): [string, NumberSetting][] => {
    const key = `EXAM_${settingsName.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}`;
    return [
      [`${settingsName}Seconds`, seconds(`${key}_SECONDS`, defaults.seconds, maxSecondsOf(type))],
      [`${settingsName}Marks`, marks(`${key}_MARKS`, defaults.marks)],
    ];
  });
  return Object.fromEntries(numbers) as Record<QuestionTypeNumber, NumberSetting>;
}

/** The one list of the numbers that can be chosen, by the card that shows them. */
export const NUMBER_GROUPS = {
  limits: {
    invitationsPerDay: { key: "INVITE_DAILY_LIMIT", min: 1, max: 2000, default: 400, fromServer: () => positiveInteger(process.env["INVITE_DAILY_LIMIT"]) },
    newStudentsPerDay: { key: "STUDENT_DAILY_LIMIT", min: 1, max: 10_000, default: 1000 },
    sessionHours: { key: "SESSION_HOURS", min: 1, max: 168, default: 24, fromServer: () => hoursIn(process.env["JWT_EXPIRES_IN"]) },
    idleMinutes: { key: "IDLE_MINUTES", min: 5, max: 480, default: 60 },
    rememberDays: { key: "REMEMBER_DAYS", min: 1, max: 90, default: 30 },
    temporaryPasswordDays: { key: "TEMPORARY_PASSWORD_DAYS", min: 1, max: 90, default: 30 },
    invitationDays: { key: "INVITATION_DAYS", min: 1, max: 30, default: 7 },
    resetLinkHours: { key: "RESET_LINK_HOURS", min: 1, max: 24, default: 1 },
    draftDays: { key: "DRAFT_DAYS", min: 7, max: 180, default: 30 },
  },
  /** Tries count for 15 minutes. A whole school can share one internet address. */
  protection: {
    triesPerAccount: { key: "SIGN_IN_TRIES_PER_ACCOUNT", min: 3, max: 50, default: 10 },
    signInsPerAddress: { key: "SIGN_INS_PER_ADDRESS", min: 20, max: 5000, default: 100 },
    quickSignInsPerAddress: { key: "QUICK_SIGN_INS_PER_ADDRESS", min: 20, max: 5000, default: 20 },
    signUpsPerAddress: { key: "SIGN_UPS_PER_ADDRESS", min: 5, max: 1000, default: 10 },
    captchaPercent: { key: "RECAPTCHA_MIN_PERCENT", min: 10, max: 90, default: 40 },
  },
  /** What the form of a new exam starts with, and how results are judged. */
  exams: {
    ...questionTypeNumbers(),
    wrongAnswerMarks: { key: "EXAM_WRONG_ANSWER_MARKS", min: 0, max: 100, default: 0, decimals: 2 },
    attempts: { key: "EXAM_ATTEMPTS", min: 1, max: 20, default: 1 },
    passPercent: { key: "EXAM_PASS_PERCENT", min: 0, max: 100, default: 40 },
    weakPercent: { key: "WEAK_RESULT_PERCENT", min: 1, max: 100, default: 60 },
    graceSeconds: { key: "EXAM_GRACE_SECONDS", min: 30, max: 600, default: 120 },
  },
} satisfies Record<string, Record<string, NumberSetting>>;

export type NumberGroup = keyof typeof NUMBER_GROUPS;
export type NumbersOf<Group extends NumberGroup> = Record<keyof (typeof NUMBER_GROUPS)[Group], number>;
export const isNumberGroup = (group: string): group is NumberGroup => Object.hasOwn(NUMBER_GROUPS, group);
export const numberSettings = (group: NumberGroup): [string, NumberSetting][] => Object.entries(NUMBER_GROUPS[group]);

function readNumber(configs: Record<string, string>, setting: NumberSetting): number {
  const saved = configs[setting.key];
  const number = saved ? Number(saved) : NaN;
  if (Number.isFinite(number) && (setting.decimals || Number.isInteger(number))) {
    return Math.min(Math.max(number, setting.min), setting.max);
  }
  return setting.fromServer?.() ?? setting.default;
}

export const readNumbers = <Group extends NumberGroup>(configs: Record<string, string>, group: Group) =>
  Object.fromEntries(numberSettings(group).map(([name, setting]) => [name, readNumber(configs, setting)])) as NumbersOf<Group>;

export const getLimits = async () => readNumbers(await getConfigs(), "limits");
export const getProtection = async () => readNumbers(await getConfigs(), "protection");
export const getExamSettings = async () => readNumbers(await getConfigs(), "exams");

// ─── Groups ───────────────────────────────────────────────────────────────────

export const CONTACT_KEYS = { siteName: "SITE_NAME", supportEmail: "SUPPORT_EMAIL", companyName: "COMPANY_NAME" } as const;
const DEFAULT_SITE_NAME = "Gradewise AI";
export const RECAPTCHA_KEYS = { siteKey: "RECAPTCHA_SITE_KEY", secretKey: "RECAPTCHA_SECRET_KEY" } as const;
export const GOOGLE_KEYS = { apiKey: "FIREBASE_API_KEY", projectId: "FIREBASE_PROJECT_ID", appId: "FIREBASE_APP_ID" } as const;

export const SETTING_GROUPS = {
  limits: numberSettings("limits").map(([, { key }]) => key),
  protection: numberSettings("protection").map(([, { key }]) => key),
  exams: numberSettings("exams").map(([, { key }]) => key),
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

/** What is saved of the contact details. Each counts alone, so that one added later needs no new save. */
const readContact = (configs: Record<string, string>): Partial<Record<keyof typeof CONTACT_KEYS, string>> =>
  Object.fromEntries(Object.entries(CONTACT_KEYS).flatMap(([name, key]) => (configs[key] ? [[name, configs[key]]] : [])));

export const getSiteName = async (): Promise<string> => (await getConfigs())[CONTACT_KEYS.siteName] || DEFAULT_SITE_NAME;

export const getRecaptchaSecret = async (): Promise<string | null> => readRecaptcha(await getConfigs()).secretKey;

/** The Firebase project whose Google sign-ins are accepted. */
export async function getGoogleProjectId(): Promise<string | null> {
  return readGroup(await getConfigs(), GOOGLE_KEYS)?.projectId ?? serverGoogleProjectId();
}

export const serverGoogleProjectId = (): string | null => process.env["FIREBASE_PROJECT_ID"] || null;

/**
 * What every visitor's browser needs. Null or missing where nothing is saved: the web app then uses the values
 * it was built with. Never add a secret.
 */
export async function getPublicSettings() {
  const configs = await getConfigs();
  const google = readGroup(configs, GOOGLE_KEYS);
  const { sessionHours, idleMinutes, rememberDays, temporaryPasswordDays, invitationDays, resetLinkHours } = readNumbers(configs, "limits");
  const { graceSeconds: _graceSeconds, ...exams } = readNumbers(configs, "exams");
  return {
    times: { sessionHours, idleMinutes, rememberDays, temporaryPasswordDays, invitationDays, resetLinkHours },
    exams,
    contact: readContact(configs),
    recaptchaSiteKey: readRecaptcha(configs).siteKey,
    // Always the project's own sign-in domain: the one under our address belongs to the project of the build.
    google: google && { ...google, authDomain: `${google.projectId}.firebaseapp.com` },
  };
}
