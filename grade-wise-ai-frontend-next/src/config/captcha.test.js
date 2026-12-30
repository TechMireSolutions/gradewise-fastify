import test from "node:test";
import assert from "node:assert/strict";

process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY = "test-site-key";
const { getCaptchaToken } = await import("./captcha.js");

const mockRecaptcha = (execute) => {
  globalThis.window = { grecaptcha: { ready: (run) => run(), execute } };
};

test("getCaptchaToken", async (t) => {
  t.after(() => {
    delete globalThis.window;
  });

  await t.test("returns the token reCAPTCHA issues for the action", async () => {
    mockRecaptcha(async (key, { action }) => `${key}:${action}`);
    assert.equal(await getCaptchaToken("login"), "test-site-key:login");
  });

  await t.test("falls back when reCAPTCHA fails", async () => {
    mockRecaptcha(async () => {
      throw new Error("blocked");
    });
    assert.equal(await getCaptchaToken("login"), "dummy-captcha-token");
  });

  await t.test("falls back when the script did not load", async () => {
    globalThis.window = {};
    assert.equal(await getCaptchaToken("login"), "dummy-captcha-token");
  });
});
