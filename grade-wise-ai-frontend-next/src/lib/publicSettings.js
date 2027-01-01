import apiClient from "./apiClient.js";

/** What counts while nothing is saved in the dashboard, or when the settings cannot be loaded. */
export const DEFAULT_PUBLIC_SETTINGS = {
  times: { sessionHours: 24, rememberDays: 30, temporaryPasswordDays: 30, invitationDays: 7, resetLinkHours: 1 },
  contact: { supportEmail: "support@gradewiseai.com", companyName: "TechMire Solutions" },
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
  contact: saved?.contact ?? DEFAULT_PUBLIC_SETTINGS.contact,
  recaptchaSiteKey: saved?.recaptchaSiteKey ?? DEFAULT_PUBLIC_SETTINGS.recaptchaSiteKey,
  google: saved?.google ?? DEFAULT_PUBLIC_SETTINGS.google,
});

let loading = null;

/** Loads them once. Never fails, so that a slow server does not stop anyone from signing in. */
export function loadPublicSettings() {
  loading ??= apiClient
    .get("/public-settings", { timeout: 5000, skipRetry: true })
    .then(({ data }) => withDefaults(data.data))
    .catch(() => {
      loading = null;
      return DEFAULT_PUBLIC_SETTINGS;
    });
  return loading;
}

/** Call it after a change, so that the next reader loads them again. */
export const forgetPublicSettings = () => {
  loading = null;
};
