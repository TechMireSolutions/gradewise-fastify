import { loadPublicSettings } from "../lib/publicSettings.js";

/** Sent when reCAPTCHA is off or unavailable; the backend decides whether to accept it. */
const FALLBACK_TOKEN = "dummy-captcha-token";
const CHECK_TIMEOUT_MS = 20_000;

let scriptLoading = null;
/** The key the script was loaded with. Any other key needs a widget of its own. */
let scriptKey = null;
const widgets = new Map();

const getSiteKey = async () => {
  const { recaptchaSiteKey: key } = await loadPublicSettings();
  return key && key !== "undefined" && key !== "dummy-key" ? key : null;
};

/** `render` is a site key, or "explicit" for widgets only. Resolves even when the script is blocked, so that the app goes on. */
function loadScript(render) {
  scriptLoading ??= new Promise((resolve) => {
    scriptKey = render;
    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${encodeURIComponent(render)}`;
    script.onload = () => {
      // Hide the badge once loaded
      const badge = document.querySelector(".grecaptcha-badge");
      if (badge) badge.style.visibility = "hidden";
      resolve();
    };
    script.onerror = () => {
      scriptLoading = null;
      resolve();
    };
    document.head.appendChild(script);
  });
  return scriptLoading;
}

function getWidget(siteKey) {
  if (!widgets.has(siteKey)) {
    const container = document.createElement("div");
    container.style.cssText = "position:absolute;left:-9999px";
    document.body.appendChild(container);
    widgets.set(siteKey, window.grecaptcha.render(container, { sitekey: siteKey, size: "invisible", badge: "inline" }));
  }
  return widgets.get(siteKey);
}

async function requestToken(siteKey, action, render = siteKey) {
  if (!window.grecaptcha) await loadScript(render);
  if (!window.grecaptcha) throw new Error("reCAPTCHA did not load. Check your connection and ad blocker.");
  await new Promise((resolve) => window.grecaptcha.ready(resolve));
  const client = scriptKey === null || scriptKey === siteKey ? siteKey : getWidget(siteKey);
  return window.grecaptcha.execute(client, { action });
}

/** Call it when a page with a form opens, so that the script is there before anyone sends it. */
export const loadRecaptcha = async () => {
  const siteKey = await getSiteKey();
  if (siteKey) await loadScript(siteKey);
};

export const getCaptchaToken = async (action) => {
  const siteKey = await getSiteKey();
  if (!siteKey) return FALLBACK_TOKEN;
  try {
    return await requestToken(siteKey, action);
  } catch {
    return FALLBACK_TOKEN;
  }
};

/** A token made with a key that is not saved yet, to find out whether it works. Google often never answers for a wrong one. */
export async function getTokenForNewKey(siteKey) {
  const refused = new Error("Google did not accept this site key for this website. Check the key and the domains listed there.");
  let timer;
  const timeout = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(refused), CHECK_TIMEOUT_MS);
  });
  try {
    return await Promise.race([requestToken(siteKey, "settings_check", "explicit"), timeout]);
  } catch (error) {
    throw error instanceof Error && error.message ? error : refused;
  } finally {
    clearTimeout(timer);
  }
}
