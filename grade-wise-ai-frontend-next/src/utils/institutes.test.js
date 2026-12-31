import test from "node:test";
import assert from "node:assert/strict";
import { getInstitutesPath, getKeyWarning, getNextSchoolYear, getStaffRoleOptions, getSuccessors } from "./institutes.js";

test("the next school year keeps the way the last one was written", () => {
  assert.equal(getNextSchoolYear("2026"), "2027");
  assert.equal(getNextSchoolYear("2026-27"), "2027-28");
  assert.equal(getNextSchoolYear("2098-99"), "2099-00");
});

test("only an owner may choose owners and admins", () => {
  assert.deepEqual(getStaffRoleOptions(true).map(({ value }) => value), ["teacher", "admin", "owner"]);
  assert.deepEqual(getStaffRoleOptions(false).map(({ value }) => value), ["teacher"]);
});

test("admins who may only view cannot hand assessments to an admin", () => {
  const staff = [{ id: 1, role: "owner" }, { id: 2, role: "admin" }, { id: 3, role: "teacher" }, { id: 4, role: "teacher" }];
  const idsFor = (isOwner, adminAssessmentAccess) =>
    getSuccessors(staff, 3, { isOwner, settings: { adminAssessmentAccess } }).map(({ id }) => id);
  assert.deepEqual(idsFor(false, "view"), [1, 4]);
  assert.deepEqual(idsFor(false, "edit"), [1, 2, 4]);
  assert.deepEqual(idsFor(true, "view"), [1, 2, 4]);
});

test("the menu opens a single institute directly", () => {
  assert.equal(getInstitutesPath([{ id: 4 }]), "/instructor/institutes/4");
  assert.equal(getInstitutesPath([{ id: 4 }, { id: 5 }]), "/instructor/institutes");
});

test("warns about a missing, refused or exhausted key, and never tells teachers", () => {
  const warn = (aiKey) => getKeyWarning({ aiKey })?.tone ?? null;
  assert.equal(warn({ hasGeminiApiKey: false, problem: null }), "warning");
  assert.equal(warn({ hasGeminiApiKey: true, problem: "rejected" }), "danger");
  assert.equal(warn({ hasGeminiApiKey: true, problem: "limit" }), "warning");
  assert.equal(warn({ hasGeminiApiKey: true, problem: null }), null);
  assert.equal(warn(null), null);
});
