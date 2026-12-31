import { describe, it, expect } from "vitest";
import { canChangeUserRole, hasRole, isAdminRole, ROLES } from "./roles.js";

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

  it("allows super admins to manage every role", () => {
    for (const targetRole of ["student", "instructor", "admin", "super_admin"]) {
      for (const newRole of ["student", "instructor", "admin", "super_admin"]) {
        expect(canChangeUserRole("super_admin", targetRole, newRole)).toBe(true);
      }
    }
  });

  it("prevents admins from granting super_admin or modifying a super_admin", () => {
    expect(canChangeUserRole("admin", "student", "super_admin")).toBe(false);
    expect(canChangeUserRole("admin", "super_admin", "student")).toBe(false);
    expect(canChangeUserRole("admin", "super_admin", "super_admin")).toBe(false);
  });

  it("allows admins to manage non-super-admin roles", () => {
    expect(canChangeUserRole("admin", "student", "instructor")).toBe(true);
    expect(canChangeUserRole("admin", "instructor", "admin")).toBe(true);
    expect(canChangeUserRole("admin", "admin", "student")).toBe(true);
  });

  it("denies role management to non-admin roles", () => {
    expect(canChangeUserRole("instructor", "student", "instructor")).toBe(false);
    expect(canChangeUserRole("student", "student", "student")).toBe(false);
  });
});
