const SITE_KEY = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
const IS_ENABLED = Boolean(SITE_KEY) && SITE_KEY !== "undefined" && SITE_KEY !== "dummy-key";
/** Sent when reCAPTCHA is off or unavailable; the backend decides whether to accept it. */
const FALLBACK_TOKEN = "dummy-captcha-token";

export const loadRecaptcha = () => {
  return new Promise((resolve) => {
    if (!IS_ENABLED || window.recaptchaLoaded) return resolve();

    const script = document.createElement("script");
    script.src = `https://www.google.com/recaptcha/api.js?render=${SITE_KEY}`;
    script.onload = () => {
      window.recaptchaLoaded = true;

      // Hide the badge once loaded
      const badge = document.querySelector(".grecaptcha-badge");
      if (badge) badge.style.visibility = "hidden";

      resolve();
    };
    // Resolve anyway so a blocked script does not block the app
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });
};

export const getCaptchaToken = (action) => {
  return new Promise((resolve) => {
    if (!IS_ENABLED || !window.grecaptcha) return resolve(FALLBACK_TOKEN);

    window.grecaptcha.ready(() => {
      window.grecaptcha
        .execute(SITE_KEY, { action })
        .then(resolve)
        .catch(() => resolve(FALLBACK_TOKEN));
    });
  });
};
