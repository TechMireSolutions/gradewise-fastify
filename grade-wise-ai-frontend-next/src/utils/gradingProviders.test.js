import test from "node:test";
import assert from "node:assert/strict";
import {
  GEMINI_API_KEY_URL,
  GEMINI_MODEL,
  GEMINI_PROVIDER,
  buildByokPayload,
  createDefaultByok,
  getByokRequirementError,
  getKeyTestError,
  isLikelyGeminiKey,
  validateByok,
} from "./gradingProviders.js";

const GEMINI_KEY = `AIza${"a".repeat(35)}`;

test("Gemini-only defaults and API key guide URL", () => {
  const value = createDefaultByok();
  assert.equal(GEMINI_PROVIDER, "gemini");
  assert.equal(GEMINI_MODEL, "gemini-3.5-flash-lite");
  assert.equal(value.provider, "gemini");
  assert.equal(value.model, "gemini-3.5-flash-lite");
  assert.equal(value.apiKey, "");
  assert.equal(GEMINI_API_KEY_URL, "https://aistudio.google.com/app/apikey");
});

test("recognizes Gemini API key prefixes", () => {
  assert.equal(isLikelyGeminiKey(GEMINI_KEY), true);
  assert.equal(isLikelyGeminiKey("AQ.abc123"), true);
  assert.equal(isLikelyGeminiKey("sk-openai-key"), false);
});

test("blank API key disables BYOK without validation errors", () => {
  assert.equal(validateByok(createDefaultByok()), null);
  assert.equal(buildByokPayload(createDefaultByok()), undefined);
  assert.equal(
    buildByokPayload({ provider: "gemini", apiKey: "   " }),
    undefined
  );
});

test("valid Gemini BYOK values are trimmed into the submission payload", () => {
  const payload = buildByokPayload({
    provider: "gemini",
    apiKey: `  ${GEMINI_KEY}  `,
  });
  assert.deepEqual(payload, {
    provider: "gemini",
    apiKey: GEMINI_KEY,
    model: GEMINI_MODEL,
  });
});

test("non-Gemini and malformed BYOK values are rejected", () => {
  assert.ok(
    validateByok({ provider: "openai", apiKey: "sk-test-key", model: "gpt-4o-mini" })
  );
  assert.ok(validateByok({ provider: "gemini", apiKey: "not-a-gemini-key" }));
  assert.ok(
    validateByok({ provider: "gemini", apiKey: `AIza${"a".repeat(4100)}` })
  );
  assert.equal(
    buildByokPayload({ provider: "openai", apiKey: "sk-test-key" }),
    undefined
  );
});

test("required policy reports a missing key and optional policy does not", () => {
  assert.match(getByokRequirementError({ apiKey: "" }, "required"), /required/i);
  assert.equal(getByokRequirementError({ apiKey: "" }, "optional"), null);
  assert.equal(getByokRequirementError({ apiKey: GEMINI_KEY }, "required"), null);
  assert.equal(getByokRequirementError({ apiKey: "" }, "required", true), null);
});

test("getKeyTestError reports a refused key, a failed request, or nothing", () => {
  const response = (result) => ({ data: { data: { data: result } }, isError: false });
  assert.equal(getKeyTestError(response({ success: false, error: "Bad key" }), "Fallback"), "Bad key");
  assert.equal(getKeyTestError(response({ success: true }), "Fallback"), null);
  assert.equal(getKeyTestError({ isError: true, error: {} }, "Fallback"), "Fallback");
  assert.equal(getKeyTestError({ isError: false }, "Fallback"), null);
});
