import { describe, expect, it, vi } from "vitest";

vi.mock("../../db/index.js", () => ({ db: {} }));

import { compareWithClass, summarizeAnswers } from "./attempt-report.service.js";

const answer = (isCorrect: boolean | null, score: string | null, studentAnswer: string | null = "x", positiveMarks = "2.00") => ({
  isCorrect, score, studentAnswer, positiveMarks,
});

describe("summarizeAnswers", () => {
  it("separates correct, partly correct, wrong, blank and ungraded answers", () => {
    expect(
      summarizeAnswers([
        answer(true, "2.00"),
        answer(false, "0.50"),
        answer(false, "-0.25"),
        answer(false, "0"),
        answer(false, "0", " "),
        answer(false, "0", '["", " "]'),
        answer(null, null, null),
        answer(null, "0"),
      ])
    ).toEqual({
      questions: 8, correct: 1, partial: 1, wrong: 2, blank: 3, grading: 1,
      marksEarned: 2.5, marksLost: 0.25, totalMarks: 16,
    });
  });

  it("counts an empty answer that a teacher gave marks as partly correct", () => {
    expect(summarizeAnswers([answer(false, "0.50", null)])).toMatchObject({ partial: 1, blank: 0, marksEarned: 0.5 });
  });

  it("does not take an answer that only looks like a list for a blank one", () => {
    expect(summarizeAnswers([answer(false, "0", "[a, b"), answer(false, "0", '["a", ""]')])).toMatchObject({ wrong: 2, blank: 0 });
  });
});

describe("compareWithClass", () => {
  const result = (studentId: number, percentage: number | null, classId: number | null = null) => ({ studentId, percentage, classId });

  it("shares a rank between equal results", () => {
    const results = [result(1, 90), result(2, 60), result(3, 60), result(4, 30)];
    expect(compareWithClass(results, 3)).toEqual({ rank: 2, rankedCount: 4, classAverage: 60, highest: 90 });
  });

  it("compares within the student's own class", () => {
    const results = [result(1, 90, 5), result(2, 60, 6), result(3, 40, 6)];
    expect(compareWithClass(results, 2)).toEqual({ rank: 1, rankedCount: 2, classAverage: 50, highest: 60 });
  });

  it("says nothing without a final result or anyone to compare with", () => {
    expect(compareWithClass([result(1, null), result(2, 50), result(3, 60)], 1)).toBeNull();
    expect(compareWithClass([result(1, 80), result(2, null)], 1)).toBeNull();
    expect(compareWithClass([result(1, 80), result(2, 50)], 9)).toBeNull();
  });
});
