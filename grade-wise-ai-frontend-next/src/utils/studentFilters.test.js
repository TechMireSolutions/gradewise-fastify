import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_FILTERS, getActiveFilters, toCandidateParams } from "./studentFilters.js";

const withFilters = (change) => ({ ...DEFAULT_FILTERS, ...change });
const localMidnight = (...date) => new Date(...date).toISOString();

test("filters that are off are not sent", () => {
  const params = toCandidateParams(DEFAULT_FILTERS);
  assert.deepEqual(JSON.parse(JSON.stringify(params)), { status: "not_enrolled" });
});

test("recent days include today and start at midnight", () => {
  const params = toCandidateParams(withFilters({ registered: "7" }), new Date(2026, 11, 31, 15, 30));
  assert.equal(params.registeredFrom, localMidnight(2026, 11, 25));
  assert.equal(params.registeredBefore, undefined);
});

test("a date range includes its last day, and an unfinished date is ignored", () => {
  const params = toCandidateParams(withFilters({ registered: "custom", from: "2026-12-01", to: "2026-12-31" }));
  assert.equal(params.registeredFrom, localMidnight(2026, 11, 1));
  assert.equal(params.registeredBefore, localMidnight(2027, 0, 1));
  assert.equal(toCandidateParams(withFilters({ registered: "custom", from: "nonsense" })).registeredFrom, undefined);
});

test("each filter in use has a label and a way to turn it off", () => {
  assert.deepEqual(getActiveFilters(DEFAULT_FILTERS), []);
  const filters = withFilters({ search: " ali ", source: "self", registered: "custom", from: "2026-12-01", fromAssessmentId: "6", classId: "2" });
  assert.equal(toCandidateParams(filters).classId, "2");
  const active = getActiveFilters(filters, [{ id: 6, title: "Biology" }], [{ id: 2, name: "9-A", schoolYear: "2026-27" }]);
  assert.deepEqual(active.map(({ label }) => label), ["“ali”", "Signed up themselves", "From Dec 1, 2026", "In Biology", "Class 9-A, 2026-27"]);
  const cleared = active.reduce((current, { reset }) => ({ ...current, ...reset }), filters);
  assert.deepEqual(cleared, DEFAULT_FILTERS);
});
