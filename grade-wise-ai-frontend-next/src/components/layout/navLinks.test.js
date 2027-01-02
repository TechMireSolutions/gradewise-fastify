import test from "node:test";
import assert from "node:assert/strict";
import {
  getBrandHref,
  getNavItems,
  getBottomNavItems,
  isActiveNavPath,
} from "./navLinks.js";

test("getBrandHref routes signed-in users to their dashboard", () => {
  assert.strictEqual(getBrandHref(null), "/");
  assert.strictEqual(getBrandHref({ role: "student" }), "/student/dashboard");
  assert.strictEqual(getBrandHref({ role: "instructor" }), "/instructor/dashboard");
  assert.strictEqual(getBrandHref({ role: "admin" }), "/admin/dashboard");
  assert.strictEqual(getBrandHref({ role: "super_admin" }), "/admin/dashboard");
});

test("getNavItems returns concise role-appropriate links", () => {
  const guest = getNavItems(null);
  assert.deepStrictEqual(guest.map((i) => i.href), ["/", "/login", "/signup"]);

  const instructor = getNavItems({ role: "instructor" });
  assert.deepStrictEqual(
    instructor.map((i) => i.name),
    ["Dashboard", "Assessments", "Create", "Students", "Analytics", "Profile"]
  );

  const staff = getNavItems({ role: "instructor" }, "/instructor/dashboard", [{ id: 7 }]);
  assert.deepStrictEqual(staff.filter(({ id }) => id === "institutes").map((i) => [i.name, i.href]), [
    ["Institute", "/instructor/institutes/7"],
  ]);

  const admin = getNavItems({ role: "admin" });
  assert.deepStrictEqual(
    admin.map((i) => i.name),
    ["Dashboard", "Users", "Institutes", "Analytics", "AI Keys", "System", "Profile"]
  );
  assert.deepStrictEqual(getNavItems({ role: "super_admin" }), admin);

  const student = getNavItems({ role: "student" });
  assert.deepStrictEqual(
    student.map((i) => i.href),
    ["/student/dashboard", "/student/analytics", "/profile"]
  );
});

test("getBottomNavItems returns empty for guests and at most 5 items for signed-in roles", () => {
  assert.deepStrictEqual(getBottomNavItems(null), []);
  for (const role of ["student", "instructor", "admin", "super_admin"]) {
    const items = getBottomNavItems({ role });
    assert.ok(items.length >= 2 && items.length <= 5, `Unexpected count for ${role}: ${items.length}`);
  }
  const instructorBottom = getBottomNavItems({ role: "instructor" });
  assert.deepStrictEqual(
    instructorBottom.map((i) => i.id),
    ["dashboard", "assessments", "create", "students"]
  );
});

test("the assessment form has no navigation at the bottom, because its own bar is there", () => {
  const count = (pathname) => getBottomNavItems({ role: "instructor" }, pathname).length;
  for (const path of ["/instructor/assessments/create", "/instructor/assessments/12/edit"]) assert.strictEqual(count(path), 0, path);
  for (const path of ["/instructor/assessments", "/instructor/assessments/12", "/instructor/assessments/12/enroll"]) assert.strictEqual(count(path), 4, path);
});

test("isActiveNavPath matches exact and nested paths without matching create under assessments", () => {
  assert.strictEqual(isActiveNavPath("/", "/"), true);
  assert.strictEqual(isActiveNavPath("/login", "/"), false);
  assert.strictEqual(isActiveNavPath("/instructor/assessments", "/instructor/assessments"), true);
  assert.strictEqual(isActiveNavPath("/instructor/assessments/12/edit", "/instructor/assessments"), true);
  assert.strictEqual(isActiveNavPath("/instructor/assessments/create", "/instructor/assessments"), false);
  assert.strictEqual(isActiveNavPath("/instructor/assessments/create", "/instructor/assessments/create"), true);
});

test("the menu follows the open dashboard, and only downwards", () => {
  const hrefs = (role, pathname) => getNavItems({ role }, pathname).map((item) => item.href);
  assert.deepStrictEqual(hrefs("admin", "/instructor/students"), hrefs("instructor"));
  assert.deepStrictEqual(hrefs("super_admin", "/student/analytics"), hrefs("student"));
  assert.deepStrictEqual(hrefs("student", "/admin/dashboard"), hrefs("student"));
});
