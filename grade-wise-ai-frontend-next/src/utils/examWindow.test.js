import test from "node:test";
import assert from "node:assert/strict";
import { getShortenedSeconds, getTimetable, getWindowState, withLocalTimes } from "./examWindow.js";

const NOW = 1_000_000;
const exam = (id, opensInSeconds, closesInSeconds, extra) =>
  withLocalTimes([{ id, opensInSeconds, closesInSeconds, opensAt: opensInSeconds == null ? null : "x", closesAt: closesInSeconds == null ? null : "x", ...extra }], NOW)[0];

test("an exam opens and closes when the server says, whatever this clock shows", () => {
  const timed = exam(1, 60, 120);
  assert.deepEqual([0, 59, 60, 119, 120].map((s) => getWindowState(timed, NOW + s * 1000)), ["upcoming", "upcoming", "open", "open", "closed"]);
  assert.equal(getWindowState(exam(2, null, null), NOW), "open");
  // The page read its clock a moment before the list arrived.
  assert.equal(getWindowState(exam(3, 0, 0), NOW - 4000), "closed");
  assert.equal(getWindowState(exam(4, 0, 60), NOW - 4000), "open");
  assert.equal(getWindowState(undefined, NOW), "open");
});

test("only an exam that ends at closing can be shorter", () => {
  const facts = { durationSeconds: 600, endsAtClose: true };
  assert.equal(getShortenedSeconds(exam(1, 0, 300, facts), NOW), 300);
  assert.equal(getShortenedSeconds(exam(1, 0, 900, facts), NOW), null);
  assert.equal(getShortenedSeconds(exam(1, 0, 300, { ...facts, endsAtClose: false }), NOW), null);
});

test("the timetable lists what can still be started, the next first", () => {
  const list = [exam(1, 500, null), exam(2, null, 90), exam(3, null, null), exam(4, 0, 0), exam(5, 10, null, { isLocked: true })];
  assert.deepEqual(getTimetable(list, NOW).map(({ id }) => id), [2, 1]);
});
