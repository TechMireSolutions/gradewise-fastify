import test from "node:test";
import assert from "node:assert/strict";
import {
  GRADING_PROVIDERS,
  buildByokPayload,
  createDefaultByok,
  getDefaultGradingModel,
  validateByok,
} from "./gradingProviders.js";

test("grading provider defaults mirror the backend providers", () => {
  assert.deepEqual(
    GRADING_PROVIDERS.map((provider) => provider.value),
    ["gemini", "groq", "openai", "claude", "mistral", "deepseek"]
  );
  assert.equal(getDefaultGradingModel("openai"), "gpt-4o-mini");
  assert.equal(getDefaultGradingModel("gemini"), "gemini-2.5-flash");
  assert.equal(getDefaultGradingModel("unknown"), GRADING_PROVIDERS[0].defaultModel);
});

test("createDefaultByok starts with a supported provider and blank key", () => {
  const value = createDefaultByok();
  assert.equal(value.provider, "gemini");
  assert.equal(value.model, "gemini-2.5-flash");
  assert.equal(value.apiKey, "");
});

test("blank API key disables BYOK without validation errors", () => {
  assert.equal(validateByok(createDefaultByok()), null);
  assert.equal(buildByokPayload(createDefaultByok()), undefined);
  assert.equal(
    buildByokPayload({ provider: "openai", model: "gpt-4o-mini", apiKey: "   " }),
    undefined
  );
});

test("valid BYOK values are trimmed into the submission payload", () => {
  const payload = buildByokPayload({
    provider: "openai",
    model: "  gpt-4o-mini  ",
    apiKey: "  sk-test-key  ",
  });
  assert.deepEqual(payload, {
    provider: "openai",
    apiKey: "sk-test-key",
    model: "gpt-4o-mini",
  });
});

test("invalid BYOK values are rejected and never produce a payload", () => {
  assert.ok(validateByok({ provider: "unknown", model: "model", apiKey: "key" }));
  assert.ok(validateByok({ provider: "openai", model: "   ", apiKey: "key" }));
  assert.ok(
    validateByok({ provider: "openai", model: "m".repeat(201), apiKey: "key" })
  );
  assert.ok(
    validateByok({ provider: "openai", model: "gpt-4o-mini", apiKey: "k".repeat(4097) })
  );
  assert.equal(
    buildByokPayload({ provider: "unknown", model: "model", apiKey: "key" }),
    undefined
  );
  assert.equal(
    buildByokPayload({ provider: "openai", model: "", apiKey: "key" }),
    undefined
  );
});
