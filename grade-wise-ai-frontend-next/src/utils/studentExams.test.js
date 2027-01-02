import test from "node:test";
import assert from "node:assert/strict";
import { describeExams, getExamAction, getExamState, groupExams } from "./studentExams.js";

const NOW = Date.parse("2027-01-10T10:00:00Z");
const HOUR = 3_600_000;
const fresh = (id, extra = {}) => ({ id, maxAttempts: 1, attemptsUsed: 0, isLocked: false, status: null, ...extra });
const done = (id, completedAt, extra = {}) =>
  fresh(id, { status: "completed", attemptId: id + 70, completedAt, attemptsUsed: 1, isLocked: true, ...extra });
const ids = (entries) => entries.map(({ exam }) => exam.id);

test("tells where a student stands with an exam", () => {
  const status = (exam) => getExamState(exam, NOW).status;
  assert.equal(status(fresh(1)), "open");
  assert.equal(status(fresh(1, { hasPendingAttempt: true })), "running");
  assert.equal(status(fresh(1, { opensOn: NOW + HOUR })), "upcoming");
  assert.equal(status(fresh(1, { closesOn: NOW - HOUR })), "closed");
  assert.equal(status(fresh(1, { isReady: false })), "unready");
  assert.equal(status(fresh(1, { isLocked: true, attemptsUsed: 1 })), "closed");
  assert.equal(status(done(1, "2027-01-04T10:00:00Z")), "done");
});

test("an exam that was begun can be opened after it closed, and a retake only while it is open", () => {
  const canOpen = (exam) => getExamState(exam, NOW).canOpen;
  assert.equal(canOpen(fresh(1, { hasPendingAttempt: true, closesOn: NOW - 1 })), true);
  assert.equal(canOpen(fresh(1, { closesOn: NOW - 1 })), false);
  const retake = done(1, "2027-01-04T10:00:00Z", { maxAttempts: 2, isLocked: false });
  assert.equal(canOpen(retake), true);
  assert.equal(canOpen({ ...retake, closesOn: NOW - 1 }), false);
});

test("names the action after what it does", () => {
  assert.equal(getExamAction({ status: "open", maxAttempts: 1, attemptsUsed: 0 }), "Start Assessment");
  assert.equal(getExamAction({ status: "running", maxAttempts: 1, attemptsUsed: 0 }), "Resume Assessment");
  assert.equal(getExamAction({ status: "running", maxAttempts: 3, attemptsUsed: 1 }), "Resume Attempt 2/3");
  assert.equal(getExamAction({ status: "done", maxAttempts: 3, attemptsUsed: 1 }), "Start Attempt 2/3");
});

test("puts the most urgent exam first and the newest result on top", () => {
  const groups = groupExams(
    [
      fresh(1, { opensOn: NOW + 5 * HOUR }),
      fresh(2),
      fresh(3, { closesOn: NOW + HOUR }),
      fresh(4, { hasPendingAttempt: true }),
      fresh(5, { opensOn: NOW + HOUR }),
      done(6, "2027-01-02T10:00:00Z"),
      done(7, "2027-01-08T10:00:00Z", { maxAttempts: 2, isLocked: false }),
      fresh(8, { closesOn: NOW - HOUR, closesAt: "2027-01-05T10:00:00Z" }),
    ],
    NOW
  );
  assert.equal(groups.next.exam.id, 4);
  assert.deepEqual(ids(groups.toTake), [3, 2, 5, 1]);
  assert.deepEqual(ids(groups.finished), [7, 8, 6]);
  assert.deepEqual(groupExams([], NOW), { next: null, toTake: [], finished: [] });
});

test("says in one sentence how things stand", () => {
  const say = (...exams) => describeExams(groupExams(exams, NOW));
  assert.equal(say(), "You have no exams to take right now.");
  assert.equal(say(fresh(1)), "1 exam is open now.");
  assert.equal(say(fresh(1), fresh(2), fresh(3, { opensOn: NOW + HOUR })), "2 exams are open now, and 1 more will open later.");
  assert.equal(say(fresh(3, { opensOn: NOW + HOUR })), "1 exam will open later.");
  assert.match(say(fresh(1, { hasPendingAttempt: true })), /^You have an exam running\./);
});
