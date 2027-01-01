import test from "node:test";
import assert from "node:assert/strict";
import { canSeeResults, countAssessments, getResultsPath, getSource, hasResults, listSources } from "./studentAssessments.js";

const finished = { attemptId: 7, completedAt: "2026-01-15T10:00:00Z", status: "completed" };
const retaking = { ...finished, status: "pending" };
const started = { attemptId: 8, completedAt: null, status: "pending" };
const untouched = { attemptId: null, completedAt: null, status: null };

test("only a submitted attempt has results, even while a retake is open", () => {
  assert.deepEqual([finished, retaking, started, untouched].map(hasResults), [true, true, false, false]);
});

test("countAssessments splits enrolled assessments into completed and pending", () => {
  assert.deepEqual(countAssessments([finished, retaking, started, untouched]), { total: 4, completed: 2, pending: 2 });
  assert.deepEqual(countAssessments([]), { total: 0, completed: 0, pending: 0 });
});

test("getResultsPath links to the attempt when it is known", () => {
  assert.equal(getResultsPath(7), "/student/analytics?attempt=7");
  assert.equal(getResultsPath(null), "/student/analytics");
});

test("lists each institute and private teacher once", () => {
  const fromSchool = { instituteId: 3, instituteName: "City School", instructorName: "Sara" };
  const fromTeacher = { instituteId: null, instituteName: null, instructorId: 4, instructorName: "Ali" };
  assert.deepEqual(listSources([fromSchool, fromTeacher, { ...fromSchool, instructorName: "Omar" }, {}]), [
    { key: "teacher-4", label: "Ali" },
    { key: "institute-3", label: "City School" },
  ]);
  assert.equal(getSource(fromSchool).label, "City School");
});

test("results that are not released count as completed, but cannot be opened", () => {
  const hidden = { completedAt: "2027-01-04T10:00:00Z", attemptId: 5, isResultHidden: true };
  assert.equal(hasResults(hidden), true);
  assert.equal(canSeeResults(hidden), false);
  assert.equal(canSeeResults({ ...hidden, isResultHidden: false }), true);
});
