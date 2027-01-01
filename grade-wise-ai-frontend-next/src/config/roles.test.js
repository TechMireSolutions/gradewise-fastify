import test from "node:test";
import assert from "node:assert/strict";
import { getAssignableRoles, getDashboardRoles, hasRole } from "./roles.js";

test("each role has its own dashboard and those below it", () => {
  assert.deepEqual(getDashboardRoles("super_admin"), ["super_admin", "instructor", "student"]);
  assert.deepEqual(getDashboardRoles("admin"), ["admin", "instructor", "student"]);
  assert.deepEqual(getDashboardRoles("instructor"), ["instructor", "student"]);
  assert.deepEqual(getDashboardRoles("student"), ["student"]);
});

test("only the super admin makes admins, and nobody makes a super admin", () => {
  assert.deepEqual(getAssignableRoles("super_admin"), ["admin", "instructor", "student"]);
  assert.deepEqual(getAssignableRoles("admin"), ["instructor", "student"]);
  assert.deepEqual(getAssignableRoles("instructor"), []);
});

test("an unknown role or requirement gives no access", () => {
  for (const role of [undefined, null, "", "guest"]) assert.equal(hasRole(role, "student"), false);
  assert.equal(hasRole("super_admin", "owner"), false);
  assert.deepEqual(getDashboardRoles(undefined), []);
});
