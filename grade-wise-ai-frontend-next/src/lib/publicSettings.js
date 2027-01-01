import apiClient from "./apiClient.js";

/** What counts while nothing is saved in the dashboard, or when the settings cannot be loaded. */
export const DEFAULT_PUBLIC_SETTINGS = {
  times: { sessionHours: 24, idleMinutes: 60, rememberDays: 30, temporaryPasswordDays: 30, invitationDays: 7, resetLinkHours: 1 },
  exams: {
    multipleChoiceSeconds: 60,
    multipleChoiceMarks: 1,
    trueFalseSeconds: 30,
    trueFalseMarks: 1,
    fillBlankSeconds: 45,
    fillBlankMarks: 1,
    matchingSeconds: 90,
    matchingMarks: 2,
    shortAnswerSeconds: 120,
    shortAnswerMarks: 2,
    wrongAnswerMarks: 0,
    attempts: 1,
    passPercent: 40,
    weakPercent: 60,
  },
  contact: { siteName: "Gradewise AI", supportEmail: "support@gradewiseai.com", companyName: "TechMire Solutions" },
  recaptchaSiteKey: process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY,
  google: {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  },
};

/** The saved settings, each with its default where nothing is saved. */
export const withDefaults = (saved) => ({
  times: { ...DEFAULT_PUBLIC_SETTINGS.times, ...saved?.times },
  exams: { ...DEFAULT_PUBLIC_SETTINGS.exams, ...saved?.exams },
  contact: { ...DEFAULT_PUBLIC_SETTINGS.contact, ...saved?.contact },
  recaptchaSiteKey: saved?.recaptchaSiteKey ?? DEFAULT_PUBLIC_SETTINGS.recaptchaSiteKey,
  google: saved?.google ?? DEFAULT_PUBLIC_SETTINGS.google,
});

let loading = null;
let loaded = DEFAULT_PUBLIC_SETTINGS;

/** The settings as last loaded, for code outside React. In a component, use `usePublicSettings`. */
export const getLoadedSettings = () => loaded;

/** Loads them once. Never fails, so that a slow server does not stop anyone from signing in. */
export function loadPublicSettings() {
  loading ??= apiClient
    .get("/public-settings", { timeout: 5000, skipRetry: true })
    .then(({ data }) => (loaded = withDefaults(data.data)))
    .catch(() => {
      loading = null;
      return loaded;
    });
  return loading;
}

/** Call it after a change, so that the next reader loads them again. */
export const forgetPublicSettings = () => {
  loading = null;
};
