import { describe, expect, it } from "vitest";
import { studentSafeOptions } from "../../student-assessments/generation.js";
import { completeQuestion } from "../question-checks.js";

const TYPES = ["short_answer", "long_answer"] as const;
const stray = { question_text: "Why?", correct_answer: "Because.", options: ["Because of it.", "names the cause (1 mark)", "وجہ بتاتا ہے (۱ نمبر)"] };

describe.each(TYPES)("choices that the AI adds to a %s question", (questionType) => {
  const block = { questionType, questionCount: 1 };

  it("become its scoring points and are not kept as choices", () => {
    const question = completeQuestion(stray, block, "en");
    expect(question).not.toHaveProperty("options");
    expect(question["rubric_points"]).toEqual(["names the cause (1 mark)", "وجہ بتاتا ہے (۱ نمبر)"]);
  });

  it("never replace the scoring points it has", () => {
    expect(completeQuestion({ ...stray, rubric_points: ["own (2)"] }, block, "en")).toMatchObject({ rubric_points: ["own (2)"] });
  });

  it("are removed in each of the four languages", () => {
    const translations = Object.fromEntries(["ur", "en", "ar", "fa"].map((code) => [code, stray]));
    expect(JSON.stringify(completeQuestion({ id: "Q1", translations }, block, "all"))).not.toContain('"options"');
  });

  it("are not shown to students in exams that already have them", () => {
    expect(studentSafeOptions({ questionType, options: stray.options, correctAnswer: "Because." })).toBeNull();
  });
});
