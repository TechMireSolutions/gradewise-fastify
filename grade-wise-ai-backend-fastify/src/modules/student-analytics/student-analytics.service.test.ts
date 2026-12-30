import { describe, it, expect, vi } from "vitest";

vi.mock("../../db/index.js", () => ({
  db: {},
  assessments: {},
  assessmentAttempts: {},
  enrollments: {},
  generatedQuestions: {},
  studentAnswers: {},
}));

import { computeAttemptPercentage } from "./student-analytics.service.js";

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
