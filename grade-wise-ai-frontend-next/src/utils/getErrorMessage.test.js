import test from "node:test";
import assert from "node:assert/strict";
import { getErrorMessage } from "./getErrorMessage.js";

test("getErrorMessage prefers the server message, then the error, then the fallback", () => {
  const apiError = Object.assign(new Error("Request failed"), {
    response: { data: { message: "Email already in use" } },
  });
  assert.equal(getErrorMessage(apiError, "Fallback"), "Email already in use");
  assert.equal(getErrorMessage(new Error("Popup closed"), "Fallback"), "Popup closed");
  assert.equal(getErrorMessage({}, "Fallback"), "Fallback");
  assert.equal(getErrorMessage(undefined, "Fallback"), "Fallback");
});
