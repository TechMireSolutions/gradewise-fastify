import { describe, it, expect, vi } from "vitest";

const select = vi.hoisted(() => vi.fn());
vi.mock("../analytics/shared.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../analytics/shared.js")>()),
  getCompletedAttempt: async () => ({ id: 9 }),
}));
vi.mock("../../db/index.js", () => ({
  db: { select },
  assessments: {},
  assessmentAttempts: {},
  enrollments: {},
  generatedQuestions: {},
  studentAnswers: {},
}));

import {
  getStudentAssessmentDetail,
  latestPerAssessment,
  summarizeAssessmentAttempts,
} from "./student-analytics.service.js";
import { computeAttemptPercentage } from "../../utils/scores.js";

describe("getStudentAssessmentDetail", () => {
  it("never reads the prompt or source links", async () => {
    const chain = { from: () => chain, where: () => chain, limit: async () => [{ id: 3 }] };
    select.mockReturnValue(chain);
    expect(await getStudentAssessmentDetail(1, 3)).toEqual({ assessment: { id: 3 }, attempt: { id: 9 } });
    expect(Object.keys(select.mock.calls[0]?.[0] ?? {})).toEqual(["id", "title", "language", "maxAttempts"]);
  });
});

describe("latestPerAssessment", () => {
  it("drops older attempts, so a better retake replaces a weak first try", () => {
    const newestFirst = [
      { assessmentId: 1, score: 90 },
      { assessmentId: 2, score: 40 },
      { assessmentId: 1, score: 30 },
    ];
    expect(latestPerAssessment(newestFirst)).toEqual(newestFirst.slice(0, 2));
  });
});

describe("computeAttemptPercentage", () => {
  it("computes percentage correctly for small-scale assessments", () => {
    expect(computeAttemptPercentage(5, 5)).toBe(100);
    expect(computeAttemptPercentage(2, 5)).toBe(40);
    expect(computeAttemptPercentage(3, 5)).toBe(60);
  });

  it("handles decimals and rounds to 2 decimal places", () => {
    expect(computeAttemptPercentage(1, 3)).toBe(33.33);
    expect(computeAttemptPercentage(7.5, 10)).toBe(75);
  });

  it("returns null when totalPossibleMarks is zero, negative, or non-finite", () => {
    expect(computeAttemptPercentage(5, 0)).toBeNull();
    expect(computeAttemptPercentage(5, -10)).toBeNull();
    expect(computeAttemptPercentage(5, Number.NaN)).toBeNull();
  });

  it("treats non-finite score as 0", () => {
    expect(computeAttemptPercentage(Number.NaN, 10)).toBe(0);
  });
});

describe("summarizeAssessmentAttempts", () => {
  it("does not count failed-generation abandoned attempts toward attemptsUsed", () => {
    const summary = summarizeAssessmentAttempts(
      [{ id: 1, status: "abandoned", score: null, completedAt: null }],
      1,
      new Set()
    );
    expect(summary.attemptsUsed).toBe(0);
    expect(summary.isLocked).toBe(false);
    expect(summary.hasPendingAttempt).toBe(false);
  });

  it("counts expired abandoned attempts that have generated questions", () => {
    const summary = summarizeAssessmentAttempts(
      [{ id: 2, status: "abandoned", score: null, completedAt: null }],
      1,
      new Set([2])
    );
    expect(summary.attemptsUsed).toBe(1);
    expect(summary.isLocked).toBe(true);
  });

  it("counts completed attempts and keeps exam unlocked when a pending attempt exists", () => {
    const completedAt = new Date("2026-12-30T10:00:00.000Z");
    const summary = summarizeAssessmentAttempts(
      [
        { id: 3, status: "completed", score: "8", completedAt },
        { id: 4, status: "pending", score: null, completedAt: null },
      ],
      1,
      new Set()
    );
    expect(summary.attemptsUsed).toBe(1);
    expect(summary.hasPendingAttempt).toBe(true);
    expect(summary.isLocked).toBe(false);
    expect(summary.status).toBe("pending");
    expect(summary.score).toBe("8");
  });
});
