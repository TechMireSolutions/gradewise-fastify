import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import type { Institute, InstituteRole } from "../../db/schema.js";
import { decideAssessmentAccess, type AssessmentAccess } from "../assessments/assessments-common.js";
import {
  canManageStaff,
  isManager,
  isOwner,
  mayChangeMarks,
  mayCreateAssessments,
  mayHandOverTo,
  seesOwnClassesOnly,
  visibleStudents,
  type InstituteAccess,
} from "./institute-access.js";
import { mustChoosePassword } from "./institute-invitations.service.js";
import { CreateInstituteSchema, RollNumberSchema } from "./institutes.schema.js";

const institute: Institute = {
  id: 3,
  name: "City School",
  code: "CITY",
  teacherStudentAccess: "institute",
  teachersCanCreate: true,
  teachersCanChangeMarks: true,
  adminAssessmentAccess: "edit",
  allowsPrivateUse: false, endsAtClose: true, teachersCanChangeMarking: true,
  createdBy: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};
const as = (role: InstituteRole | null, settings: Partial<Institute> = {}, isSiteAdmin = false): InstituteAccess => ({
  institute: { ...institute, ...settings },
  role,
  isSiteAdmin,
});

const TEACHER = 2;
const ownOfInstitute = { instructorId: TEACHER, instituteId: 3, isAssigned: false };
const assigned = { ...ownOfInstitute, isAssigned: true };
const privateWork = { instructorId: TEACHER, instituteId: null, isAssigned: false };
const viewOnly: Partial<Institute> = { adminAssessmentAccess: "view" };

describe("who can do what with an assessment", () => {
  it.each<[string, typeof ownOfInstitute | typeof privateWork, number, string, InstituteAccess | null, AssessmentAccess]>([
    ["private: its teacher", privateWork, TEACHER, "instructor", null, "manage"],
    ["private: anyone else", privateWork, 9, "instructor", null, "none"],
    ["private: a site admin", privateWork, 9, "admin", null, "manage"],
    ["institute: its teacher", ownOfInstitute, TEACHER, "instructor", as("teacher"), "manage"],
    ["institute: its teacher after leaving", ownOfInstitute, TEACHER, "instructor", as(null), "none"],
    ["institute: a colleague", ownOfInstitute, 9, "instructor", as("teacher"), "none"],
    ["institute: the owner", ownOfInstitute, 9, "instructor", as("owner", viewOnly), "manage"],
    ["institute: an admin", ownOfInstitute, 9, "instructor", as("admin"), "manage"],
    ["institute: an admin who may only view", ownOfInstitute, 9, "instructor", as("admin", viewOnly), "view"],
    ["institute: that admin's own work", { ...ownOfInstitute, instructorId: 9 }, 9, "instructor", as("admin", viewOnly), "manage"],
    ["assigned: its teacher", assigned, TEACHER, "instructor", as("teacher"), "content"],
    ["assigned: its teacher after leaving", assigned, TEACHER, "instructor", as(null), "none"],
    ["assigned: a colleague", assigned, 9, "instructor", as("teacher"), "none"],
    ["assigned: the owner", assigned, 9, "instructor", as("owner", viewOnly), "manage"],
    ["assigned: an admin", assigned, 9, "instructor", as("admin"), "manage"],
    ["assigned: an admin who may only view", assigned, 9, "instructor", as("admin", viewOnly), "view"],
    ["assigned: such an admin as its teacher", assigned, TEACHER, "instructor", as("admin", viewOnly), "content"],
    ["institute: its student", ownOfInstitute, 9, "instructor", as("student"), "none"],
    ["institute: a site admin", ownOfInstitute, 9, "super_admin", as(null, {}, true), "manage"],
  ])("%s", (_who, assessment, id, role, access, expected) => {
    expect(decideAssessmentAccess(assessment, { id, role }, access)).toBe(expected);
  });
});

describe("rights in an institute", () => {
  it("lets admins manage teachers, and only owners manage owners and admins", () => {
    const allowed = (access: InstituteAccess) =>
      (["owner", "admin", "teacher"] as const).filter((role) => canManageStaff(access, role));
    expect(allowed(as("owner"))).toEqual(["owner", "admin", "teacher"]);
    expect(allowed(as("admin"))).toEqual(["teacher"]);
    expect(allowed(as("teacher"))).toEqual([]);
    expect([isManager(as("student")), isManager(as(null)), isOwner(as("admin"))]).toEqual([false, false, false]);
  });

  it("lets the institute leave marks to its owner and admins", () => {
    const managersOnly = { teachersCanChangeMarks: false };
    expect(mayChangeMarks(as("teacher"))).toBe(true);
    expect(mayChangeMarks(as("teacher", managersOnly))).toBe(false);
    expect([as("owner", managersOnly), as("admin", managersOnly), as("teacher", managersOnly, true)].every(mayChangeMarks)).toBe(true);
  });

  it("follows the switch for assessments by teachers", () => {
    const assignedOnly = { teachersCanCreate: false };
    expect(mayCreateAssessments(as("teacher"))).toBe(true);
    expect(mayCreateAssessments(as("teacher", assignedOnly))).toBe(false);
    expect(mayCreateAssessments(as("admin", assignedOnly))).toBe(true);
    expect(mayCreateAssessments(as("student"))).toBe(false);
  });

  it("keeps admins who may only view from taking over a colleague's assessments", () => {
    const viewOnly = { adminAssessmentAccess: "view" as const };
    expect(mayHandOverTo(as("admin", viewOnly), "admin")).toBe(false);
    expect(mayHandOverTo(as("admin", viewOnly), "teacher")).toBe(true);
    expect(mayHandOverTo(as("admin", viewOnly), "owner")).toBe(true);
    expect(mayHandOverTo(as("owner", viewOnly), "admin")).toBe(true);
    expect(mayHandOverTo(as("admin"), "admin")).toBe(true);
  });

  it("limits only teachers to their own classes", () => {
    const own = { teacherStudentAccess: "classes" as const };
    expect(seesOwnClassesOnly(as("teacher", own))).toBe(true);
    expect(seesOwnClassesOnly(as("admin", own))).toBe(false);
    expect(seesOwnClassesOnly(as("teacher"))).toBe(false);
  });

  it("shows students to nobody outside the staff", () => {
    const { sql } = new PgDialect().sqlToQuery(visibleStudents(as("student"), 9));
    expect(sql).toBe("false");
  });
});

describe("joining the staff", () => {
  it("asks for a new password unless the account is certainly the person's own", () => {
    expect(mustChoosePassword(undefined)).toBe(true);
    expect(mustChoosePassword({ createdBy: 7, verified: true })).toBe(true);
    expect(mustChoosePassword({ createdBy: null, verified: false })).toBe(true);
    expect(mustChoosePassword({ createdBy: null, verified: true })).toBe(false);
  });
});

describe("codes and roll numbers", () => {
  it("are tidied, and refused when they could be confused in a sign-in name", () => {
    const code = (value: string) =>
      CreateInstituteSchema.safeParse({ name: "City School", code: value, ownerName: "Ali Khan", ownerEmail: "ali@example.test" }).data?.code;
    expect(code(" city ")).toBe("CITY");
    for (const bad of ["C", "CITY-1", "1CITY", "CITY SCHOOL", "ABCDEFGHIJK"]) expect(code(bad)).toBeUndefined();
    expect(RollNumberSchema.parse(" 9a-12 ")).toBe("9A-12");
    for (const bad of ["", "-1", "a b", "1".repeat(21)]) expect(RollNumberSchema.safeParse(bad).success).toBe(false);
  });
});
