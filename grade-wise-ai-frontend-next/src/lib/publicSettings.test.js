import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_PUBLIC_SETTINGS, withDefaults } from "./publicSettings.js";

test("withDefaults keeps the values of the build where nothing is saved", () => {
  assert.deepEqual(withDefaults(undefined), DEFAULT_PUBLIC_SETTINGS);
  const google = { projectId: "new", apiKey: "key", appId: "app", authDomain: "new.firebaseapp.com" };
  const settings = withDefaults({ times: { sessionHours: 8 }, contact: null, recaptchaSiteKey: "saved", google });
  assert.equal(settings.times.sessionHours, 8);
  assert.equal(settings.times.invitationDays, 7);
  assert.deepEqual(settings.contact, DEFAULT_PUBLIC_SETTINGS.contact);
  assert.equal(withDefaults({ contact: { companyName: "School" } }).contact.siteName, "Gradewise AI");
  assert.equal(withDefaults({ exams: { wrongAnswerMarks: 0.25 } }).exams.passPercent, 40);
  assert.equal(settings.recaptchaSiteKey, "saved");
  assert.equal(settings.google, google);
});
