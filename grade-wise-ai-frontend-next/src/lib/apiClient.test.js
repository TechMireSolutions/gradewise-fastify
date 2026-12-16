import test from "node:test";
import assert from "node:assert/strict";
import { isRetryableError } from "./apiClient.js";

test("isRetryableError", async (t) => {
  await t.test("retries a GET that timed out", () => {
    assert.equal(isRetryableError({ config: { method: "get" }, code: "ECONNABORTED" }), true);
  });

  await t.test("never retries a request marked skipRetry", () => {
    assert.equal(isRetryableError({ config: { method: "get", skipRetry: true }, code: "ECONNABORTED" }), false);
    assert.equal(
      isRetryableError({ config: { method: "get", skipRetry: true }, response: { status: 504 } }),
      false
    );
  });

  await t.test("never retries non-GET requests", () => {
    assert.equal(isRetryableError({ config: { method: "post" }, code: "ECONNABORTED" }), false);
  });
});
