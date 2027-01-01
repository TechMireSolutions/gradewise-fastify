import { describe, expect, it } from "vitest";
import type { RubricBreakdown } from "../../db/schema.js";
import { correctGrade, getCriteriaToMark } from "./mark-correction.js";

const plain = { questionType: "short_answer" as const, marking: null, correctAnswer: "The model answer", positiveMarks: "2.00" };
const onCriteria = {
  ...plain,
  marking: { criteria: [{ key: "facts" as const, weight: 60 }, { name: "Examples", weight: 40 }] },
};
const graded = (awardedScore: number, feedback: string): RubricBreakdown => ({ awardedScore, maxScore: 2, criteria: [], feedback });

describe("correctGrade", () => {
  it("replaces one mark and decides the verdict from it", () => {
    expect(correctGrade(plain, null, { score: 2 })).toEqual({ score: 2, isCorrect: true, rubricBreakdown: null });
    expect(correctGrade(plain, null, { score: 0.75 })).toEqual({ score: 0.75, isCorrect: false, rubricBreakdown: null });
    expect(correctGrade(plain, null, { score: 0 })).toMatchObject({ score: 0, isCorrect: false });
  });

  it("keeps the breakdown equal to the mark, with feedback only while it still fits", () => {
    expect(correctGrade(plain, graded(0.5, "Name the cause."), { score: 1 }).rubricBreakdown).toEqual(graded(1, "Name the cause."));
    expect(correctGrade(plain, graded(0.5, "Name the cause."), { score: 2 }).rubricBreakdown).not.toHaveProperty("feedback");
    expect(correctGrade(plain, graded(2, "Correct."), { score: 1 }).rubricBreakdown).not.toHaveProperty("feedback");
  });

  it("adds up the marks of the criteria, also for an answer that was never graded", () => {
    expect(correctGrade(onCriteria, null, { criteria: [1.2, 0.3] })).toEqual({
      score: 1.5,
      isCorrect: false,
      rubricBreakdown: {
        awardedScore: 1.5,
        maxScore: 2,
        criteria: [
          { criterion: "Correct facts", key: "facts", status: "met", marks: 1.2, maxMarks: 1.2 },
          { criterion: "Examples", status: "partial", marks: 0.3, maxMarks: 0.8 },
        ],
      },
    });
    expect(correctGrade(onCriteria, null, { criteria: [1.2, 0.8] })).toMatchObject({ score: 2, isCorrect: true });
  });

  it.each([
    ["more than the question has", plain, { score: 2.01 }],
    ["less than nothing", plain, { score: -0.25 }],
    ["criteria where there are none", plain, { criteria: [1] }],
    ["one mark where there are criteria", onCriteria, { score: 1 }],
    ["too few criteria", onCriteria, { criteria: [1] }],
    ["more than a criterion's share", onCriteria, { criteria: [1, 1] }],
  ])("refuses %s", (_what, question, input) => {
    expect(() => correctGrade(question, null, input)).toThrow(expect.objectContaining({ code: "INVALID_MARK", statusCode: 400 }));
  });
});

it("tells what each criterion can earn", () => {
  expect(getCriteriaToMark(plain)).toEqual([]);
  expect(getCriteriaToMark(onCriteria)).toEqual([
    { criterion: "Correct facts", key: "facts", maxMarks: 1.2 },
    { criterion: "Examples", key: undefined, maxMarks: 0.8 },
  ]);
});
