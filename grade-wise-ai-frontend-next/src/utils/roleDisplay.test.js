import test from "node:test";
import assert from "node:assert/strict";
import {
  ROLE_LABELS,
  getRoleBadgeColor,
  formatRole,
} from "./roleDisplay.js";
import { statusTone } from "../lib/ui.js";

test("getRoleBadgeColor gives every role the same neutral badge", () => {
  for (const role of [...Object.keys(ROLE_LABELS), "other", null]) {
    assert.strictEqual(getRoleBadgeColor(role), statusTone.neutral);
  }
});

test("formatRole", async (t) => {
  await t.test("formats snake_case roles to Title Case", () => {
    assert.strictEqual(formatRole("super_admin"), "Super Admin");
    assert.strictEqual(formatRole("admin"), "Admin");
    assert.strictEqual(formatRole("instructor"), "Instructor");
    assert.strictEqual(formatRole("student"), "Student");
  });

  await t.test("exposes ROLE_LABELS for all four platform roles", () => {
    assert.deepStrictEqual(ROLE_LABELS, {
      super_admin: "Super Admin",
      admin: "Admin",
      instructor: "Instructor",
      student: "Student",
    });
  });

  await t.test("returns Unknown when role is null or undefined", () => {
    assert.strictEqual(formatRole(null), "Unknown");
    assert.strictEqual(formatRole(undefined), "Unknown");
    assert.strictEqual(formatRole(""), "Unknown");
  });
});
