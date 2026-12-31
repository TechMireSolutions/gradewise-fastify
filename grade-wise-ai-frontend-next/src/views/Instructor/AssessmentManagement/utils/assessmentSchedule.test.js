import test from "node:test";
import assert from "node:assert/strict";
import { getScheduleErrors, getScheduleWarning, joinLocalTime, splitLocalTime, toApiTime, toLocalTime } from "./assessmentSchedule.js";

test("a time survives the way to the server and back", () => {
  const text = "2027-01-04T09:05";
  assert.equal(toLocalTime(toApiTime(text)), text);
  assert.equal(joinLocalTime(splitLocalTime(text)), text);
  assert.deepEqual([toLocalTime(null), toApiTime(""), toApiTime("2027-01-04T"), joinLocalTime({ date: "", time: "" })], ["", null, null, ""]);
});

test("half a time is an error on the empty half, never silently dropped", () => {
  assert.deepEqual(Object.keys(getScheduleErrors({ opensAt: "2027-01-04T", closesAt: "T09:00" })), ["opensAt-time", "closesAt"]);
  assert.deepEqual(getScheduleErrors({ opensAt: "", closesAt: "" }), {});
  assert.deepEqual(getScheduleErrors(undefined), {});
});

test("closing must come after opening", () => {
  assert.ok(getScheduleErrors({ opensAt: "2027-01-04T09:00", closesAt: "2027-01-04T09:00" }).closesAt);
  assert.deepEqual(getScheduleErrors({ opensAt: "2027-01-04T09:00", closesAt: "2027-01-04T09:01" }), {});
});

test("warns about a past closing time and about too little time", () => {
  const now = new Date("2027-01-04T08:00").getTime();
  const times = { opensAt: "2027-01-04T09:00", closesAt: "2027-01-04T09:30" };
  assert.match(getScheduleWarning(times, { totalSeconds: 3600, endsAtClose: true }, now), /full time/);
  assert.equal(getScheduleWarning(times, { totalSeconds: 3600, endsAtClose: false }, now), null);
  assert.equal(getScheduleWarning(times, { totalSeconds: 1800, endsAtClose: true }, now), null);
  assert.match(getScheduleWarning({ closesAt: "2027-01-04T07:00" }, { totalSeconds: 60, endsAtClose: true }, now), /has passed/);
});
