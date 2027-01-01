import test from "node:test";
import assert from "node:assert/strict";
import { describeActivity } from "./activity.js";

test("describes what was done, to whom", () => {
  const say = (action, details = {}, targetName = "Sara") => describeActivity({ action, details, targetName });
  assert.equal(say("role_changed", { from: "student", to: "instructor" }), "changed the role of Sara from Student to Instructor");
  assert.equal(say("user_stopped"), "stopped the account of Sara");
  assert.equal(say("ai_keys_added", { provider: "gemini", purpose: "text", count: 1 }, null), "added 1 AI key for gemini (writing questions)");
  assert.equal(
    say("ai_key_policy_changed", { instructor: "required", student: "disabled" }, null),
    "set own AI keys to required for instructors and not allowed for students"
  );
  assert.equal(say("email_account_saved", {}, null), "changed the account that sends the emails");
  assert.equal(say("settings_saved", { group: "recaptcha" }, null), "changed the settings for reCAPTCHA keys");
  assert.equal(say("something_new"), "something new");
});
