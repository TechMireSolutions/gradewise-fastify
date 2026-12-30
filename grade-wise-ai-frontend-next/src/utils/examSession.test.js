import test from "node:test";
import assert from "node:assert/strict";
import {
  autoSubmitDelayMs,
  canRetrySubmit,
  crossedTimeMark,
  EXAM_TIME_MARKS,
  formatTime,
  clearExamDraft,
  pruneExamDrafts,
  resolveRemainingSeconds,
  restoreExamDraft,
  saveExamDraft,
  secondsUntil,
} from "./examSession.js";

function memoryStorage() {
  const map = new Map();
  return {
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

const blank = [{ id: 1, answer: null }, { id: 2, answer: null }, { id: 3, answer: null }];

test("answers survive a refresh with their original types", () => {
  const storage = memoryStorage();
  saveExamDraft(7, [{ id: 1, answer: false }, { id: 2, answer: "text" }, { id: 3, answer: null }], storage);
  assert.deepEqual(restoreExamDraft(7, blank, storage).map((q) => q.answer), [false, "text", null]);
});

test("drafts never leak into another attempt and are removed on clear", () => {
  const storage = memoryStorage();
  saveExamDraft(7, [{ id: 1, answer: "x" }], storage);
  assert.equal(restoreExamDraft(8, blank, storage), blank);
  clearExamDraft(7, storage);
  assert.equal(restoreExamDraft(7, blank, storage), blank);
});

test("corrupt or blocked storage does not break the exam", () => {
  const storage = memoryStorage();
  storage.setItem("gradewise_exam_draft_7", "{oops");
  assert.equal(restoreExamDraft(7, blank, storage), blank);
  const blocked = { setItem: () => { throw new Error("quota"); } };
  assert.doesNotThrow(() => saveExamDraft(7, blank, blocked));
});

test("pruneExamDrafts removes only old drafts", () => {
  const storage = memoryStorage();
  const now = 30 * 24 * 60 * 60 * 1000;
  saveExamDraft(1, blank, storage, 0);
  saveExamDraft(2, blank, storage, now - 1000);
  storage.setItem("theme-storage", "x");
  pruneExamDrafts(storage, now);
  assert.deepEqual([storage.key(0), storage.key(1), storage.length], ["gradewise_exam_draft_2", "theme-storage", 2]);
});

test("the server's remaining time wins, including zero", () => {
  assert.equal(resolveRemainingSeconds({ remainingSeconds: 200, durationSeconds: 600 }, blank), 200);
  assert.equal(resolveRemainingSeconds({ remainingSeconds: 0, durationSeconds: 600 }, blank), 0);
  assert.equal(resolveRemainingSeconds({ durationSeconds: 600 }, blank), 600);
  assert.equal(resolveRemainingSeconds({}, blank), 180);
});

test("secondsUntil follows the clock rather than counted ticks", () => {
  assert.equal(secondsUntil(60_000, 0), 60);
  assert.equal(secondsUntil(60_000, 45_500), 15);
  assert.equal(secondsUntil(60_000, 90_000), 0);
});

test("automatic submission starts at once and retries well within the grace period", () => {
  assert.deepEqual([0, 1, 2, 50].map(autoSubmitDelayMs), [0, 2_000, 4_000, 10_000]);
});

test("only failures without a verdict from the server are retried", () => {
  for (const status of [null, 408, 429, 500, 503]) assert.equal(canRetrySubmit({ status }), true);
  for (const status of [400, 401, 403, 404]) assert.equal(canRetrySubmit({ status }), false);
});

test("formatTime shows hours only when needed", () => {
  assert.equal(formatTime(0), "0:00");
  assert.equal(formatTime(65), "1:05");
  assert.equal(formatTime(3599), "59:59");
  assert.equal(formatTime(3600), "1:00:00");
  assert.equal(formatTime(5405), "1:30:05");
  assert.equal(formatTime(undefined), "0:00");
});

test("crossedTimeMark reports each mark once, as the time passes it", () => {
  assert.equal(crossedTimeMark(302, 301, EXAM_TIME_MARKS), null);
  assert.equal(crossedTimeMark(301, 300, EXAM_TIME_MARKS), 300);
  assert.equal(crossedTimeMark(300, 299, EXAM_TIME_MARKS), null);
  // A tab that slept past two marks announces only the one still true.
  assert.equal(crossedTimeMark(400, 45, EXAM_TIME_MARKS), 60);
  // Time that ran out, or a timer that starts again, announces nothing.
  assert.equal(crossedTimeMark(20, 0, EXAM_TIME_MARKS), null);
  assert.equal(crossedTimeMark(3, 60, EXAM_TIME_MARKS), null);
});
