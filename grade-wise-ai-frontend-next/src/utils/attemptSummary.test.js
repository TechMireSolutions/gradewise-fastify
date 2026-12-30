import test from "node:test";
import assert from "node:assert/strict";
import { getAttemptSummary } from "./attemptSummary.js";

test("getAttemptSummary", async (t) => {
  await t.test("reads a submission", () => {
    const summary = getAttemptSummary({
      title: "Optics",
      scorePercentage: 75,
      correctAnswersCount: 3,
      totalQuestionsCount: 4,
      startedAt: "2026-01-01T10:00:00Z",
      completedAt: "2026-01-01T10:02:05Z",
    });
    assert.deepEqual(summary, {
      title: "Optics",
      scorePercentage: 75,
      correctCount: 3,
      questionCount: 4,
      pendingCount: 0,
      incorrectCount: 1,
      timeTaken: "2m 5s",
    });
  });

  await t.test("counts the results when no total is given", () => {
    assert.equal(getAttemptSummary({ results: [{}, {}] }).questionCount, 2);
  });

  await t.test("does not count answers awaiting grading as incorrect", () => {
    const summary = getAttemptSummary({
      totalQuestionsCount: 3,
      correctAnswersCount: 1,
      pendingGradingCount: 1,
    });
    assert.equal(summary.pendingCount, 1);
    assert.equal(summary.incorrectCount, 1);
  });

  await t.test("never invents figures for an unknown attempt", () => {
    assert.deepEqual(getAttemptSummary({}), {
      title: "Assessment",
      scorePercentage: 0,
      correctCount: 0,
      questionCount: 0,
      pendingCount: 0,
      incorrectCount: 0,
      timeTaken: "0m 0s",
    });
  });
});
