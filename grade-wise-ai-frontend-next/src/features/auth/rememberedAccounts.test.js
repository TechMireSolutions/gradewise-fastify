import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  getRememberedAccounts,
  saveRememberedAccount,
  removeRememberedAccount,
  toRememberedAccount,
} from "./rememberedAccounts.js";

const store = new Map();
globalThis.window = globalThis.window ?? {};
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
};

beforeEach(() => store.clear());

test("keeps only display fields for a remembered account", () => {
  saveRememberedAccount({
    id: 5,
    name: "Ayesha",
    email: "ayesha@example.com",
    role: "instructor",
    verified: true,
    provider: "manual",
  });
  const [account] = getRememberedAccounts();
  assert.deepEqual(Object.keys(account).sort(), ["avatar", "email", "id", "lastLogin", "name", "provider"]);
  assert.equal(account.id, 5);
  assert.equal(account.role, undefined);
});

test("strips full user snapshots saved by older versions", () => {
  store.set(
    "gradewise_remembered_accounts",
    JSON.stringify([{ id: 3, email: "old@example.com", name: "Old", role: "admin", userSnapshot: { role: "admin" } }])
  );
  const [account] = getRememberedAccounts();
  assert.equal(account.userSnapshot, undefined);
  assert.equal(account.role, undefined);
  assert.ok(!store.get("gradewise_remembered_accounts").includes("userSnapshot"));
});

test("drops entries without a valid user id", () => {
  assert.equal(toRememberedAccount({ email: "x@example.com" }), null);
});

test("removes an account by email and caps the list at four", () => {
  for (let i = 1; i <= 5; i++) saveRememberedAccount({ id: i, email: `u${i}@example.com` });
  assert.equal(getRememberedAccounts().length, 4);
  const remaining = removeRememberedAccount("U5@example.com");
  assert.equal(remaining.length, 3);
});
