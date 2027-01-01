import test from "node:test";
import assert from "node:assert/strict";
import { getActiveDashboardRole, getDestinationRoute, getLoginPath, getPostLoginRoute } from "./redirectByRole.js";

test("getDestinationRoute", async (t) => {
  await t.test("returns /admin/dashboard for super_admin", () => {
    assert.strictEqual(getDestinationRoute("super_admin"), "/admin/dashboard");
  });

  await t.test("returns /admin/dashboard for admin", () => {
    assert.strictEqual(getDestinationRoute("admin"), "/admin/dashboard");
  });

  await t.test("returns /instructor/dashboard for instructor", () => {
    assert.strictEqual(getDestinationRoute("instructor"), "/instructor/dashboard");
  });

  await t.test("returns /student/dashboard for student", () => {
    assert.strictEqual(getDestinationRoute("student"), "/student/dashboard");
  });

  await t.test("returns /profile fallback for unknown or missing role", () => {
    assert.strictEqual(getDestinationRoute(null), "/profile");
    assert.strictEqual(getDestinationRoute(undefined), "/profile");
    assert.strictEqual(getDestinationRoute("guest"), "/profile");
  });
});

test("signing in returns the user to the page they asked for", () => {
  const exam = "/student/assessments/5/take";
  assert.equal(getLoginPath(exam), `/login?next=${encodeURIComponent(exam)}`);
  assert.equal(getPostLoginRoute("student", getLoginPath(exam).slice("/login".length)), exam);
  assert.equal(getPostLoginRoute("admin", "?next=/instructor/assessments?page=2"), "/instructor/assessments?page=2");
  assert.equal(getLoginPath("/"), "/login");
  assert.equal(getPostLoginRoute("student", ""), "/student/dashboard");
});

test("signing in never leaves the site or enters another role's section", () => {
  const attacks = [
    "https://evil.test/student/x", "//evil.test/student", "/\\evil.test/student", "/\t/evil.test/student",
    "javascript:alert(1)", "/student/../admin/dashboard", "/admin/dashboard", "/studentx", "/login",
  ];
  for (const next of attacks) {
    assert.equal(getPostLoginRoute("student", `?next=${encodeURIComponent(next)}`), "/student/dashboard", next);
  }
});

test("higher roles return to the dashboards below them, lower roles never go up", () => {
  const exam = "/student/assessments/5/take";
  for (const role of ["instructor", "admin", "super_admin"]) assert.equal(getPostLoginRoute(role, `?next=${exam}`), exam);
  assert.equal(getPostLoginRoute("instructor", "?next=/admin/dashboard"), "/instructor/dashboard");
  assert.equal(getPostLoginRoute("admin", "?next=/admin/users"), "/admin/users");
});

test("the open dashboard follows the address, within what the role may open", () => {
  assert.equal(getActiveDashboardRole("super_admin", "/instructor/students"), "instructor");
  assert.equal(getActiveDashboardRole("admin", "/student/analytics"), "student");
  assert.equal(getActiveDashboardRole("super_admin", "/admin/users"), "super_admin");
  assert.equal(getActiveDashboardRole("admin", "/profile"), "admin");
  assert.equal(getActiveDashboardRole("student", "/admin/dashboard"), "student");
});
