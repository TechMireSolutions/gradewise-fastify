import { describe, it, expect } from "vitest";
import { canGiveRole, canManageAccount, hasRole, isAdminRole, ROLES } from "./roles.js";

describe("role helpers", () => {
  it("gives each role everything the roles below it have, and nothing above", () => {
    const allowed = (minimum: (typeof ROLES)[number]) => ROLES.filter((role) => hasRole(role, minimum)).sort();
    expect(allowed("student")).toEqual(["admin", "instructor", "student", "super_admin"]);
    expect(allowed("instructor")).toEqual(["admin", "instructor", "super_admin"]);
    expect(allowed("admin")).toEqual(["admin", "super_admin"]);
    expect(allowed("super_admin")).toEqual(["super_admin"]);
  });

  it("gives an unknown role nothing", () => {
    for (const role of ["", "guest", "Admin"]) expect(hasRole(role, "student")).toBe(false);
  });

  it("identifies admin roles", () => {
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("super_admin")).toBe(true);
    expect(isAdminRole("instructor")).toBe(false);
  });

  /** Each role may change exactly the accounts of these roles. Nobody reaches the super admin, or someone equal. */
  it.each([
    ["super_admin", ["admin", "instructor", "student"]],
    ["admin", ["instructor", "student"]],
    ["instructor", []],
    ["student", []],
    ["guest", []],
  ])("%s manages and hands out only %j", (requester, manageable) => {
    expect(ROLES.filter((role) => canManageAccount(requester, role)).sort()).toEqual(manageable);
    expect(ROLES.filter((role) => canGiveRole(requester, role)).sort()).toEqual(manageable);
  });
});
