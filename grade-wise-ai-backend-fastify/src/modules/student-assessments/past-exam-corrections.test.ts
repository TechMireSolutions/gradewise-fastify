import { describe, expect, it } from "vitest";
import { findCorrection, isPlaceholderQuestion, type GradedRow } from "./past-exam-corrections.js";

const since = new Date("2026-12-19");

function row(question: object, answer: object): GradedRow {
  return {
    question: { id: 1, questionText: "Q?", positiveMarks: "1.00", negativeMarks: "0.25", ...question },
    answer: { id: 9, rubricBreakdown: null, submittedAt: new Date("2026-12-25"), ...answer },
  } as unknown as GradedRow;
}
const trueFalse = (correctAnswer: string, studentAnswer: string, isCorrect: boolean, score: string) =>
  row({ questionType: "true_false", correctAnswer }, { studentAnswer, isCorrect, score });
const written = (answer: object) =>
  row(
    { questionType: "short_answer", correctAnswer: "Model" },
    { studentAnswer: "Paraphrase", isCorrect: false, score: "-0.25", ...answer }
  );

describe("findCorrection", () => {
  it("fixes both directions of inverted True/False grades", () => {
    expect(findCorrection(trueFalse("درست", "true", false, "-0.25"), since)).toMatchObject({ isCorrect: true, score: 1 });
    expect(findCorrection(trueFalse("درست", "false", true, "1.00"), since)).toMatchObject({ isCorrect: false, score: -0.25 });
  });

  it("leaves correct True/False grades alone", () => {
    expect(findCorrection(trueFalse("True", "true", true, "1.00"), since)).toBeNull();
    expect(findCorrection(trueFalse("غلط", "true", false, "-0.25"), since)).toBeNull();
    expect(findCorrection(trueFalse("True", "", false, "0.00"), since)).toBeNull();
  });

  it("flags only written answers the AI never graded", () => {
    expect(findCorrection(written({}), since)).toEqual({ kind: "needs_ai", answerId: 9, oldScore: -0.25 });
    expect(findCorrection(written({ rubricBreakdown: { awardedScore: 0 } }), since)).toBeNull();
    expect(findCorrection(written({ studentAnswer: " ", score: "0" }), since)).toBeNull();
    expect(findCorrection(written({ isCorrect: null, score: null }), since)).toBeNull();
    expect(findCorrection(written({ submittedAt: new Date("2026-12-01") }), since)).toBeNull();
  });

  it("does not regrade placeholder questions", () => {
    expect(isPlaceholderQuestion({ questionText: "Question 3 (generation failed)" })).toBe(true);
    expect(isPlaceholderQuestion({ questionText: "Question 2 (short_answer)" })).toBe(true);
    expect(isPlaceholderQuestion({ questionText: "Question 2 asks what?" })).toBe(false);
    const placeholder = written({});
    placeholder.question.questionText = "Question 1 (generation failed)";
    expect(findCorrection(placeholder, since)).toBeNull();
  });
});
