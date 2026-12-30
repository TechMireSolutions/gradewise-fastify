import { describe, expect, it } from "vitest";
import { resolveChoiceKey, toQuestionContent } from "./question-content.js";
import { deterministicGrade } from "./student-evaluation.service.js";
import { parseUnifiedAssignmentQuestionsFromAI } from "../assessments/question-generation.js";

describe("toQuestionContent", () => {
  it("stores localized True/False keys canonically", () => {
    expect(
      toQuestionContent({ question_text: "س", correct_answer: "درست" }, "true_false")?.correctAnswer
    ).toBe("True");
    expect(
      toQuestionContent({ question_text: "س", correct_answer: "خطأ" }, "true_false")?.correctAnswer
    ).toBe("False");
  });

  it("keeps aligned matching pairs", () => {
    const content = toQuestionContent(
      { question_text: "Match", left_items: ["a", "b"], right_items: ["1", "2"], correct_answer: '{"a":"1","b":"2"}' },
      "matching"
    );
    expect(JSON.parse(content?.options?.[0] ?? "{}")).toEqual({
      leftItems: ["a", "b"],
      rightItems: ["1", "2"],
    });
  });

  it.each([
    ["missing question", null, "short_answer"],
    ["blank text", { question_text: " ", correct_answer: "x" }, "short_answer"],
    ["no answer key", { question_text: "Q" }, "short_answer"],
    ["unreadable True/False key", { question_text: "Q", correct_answer: "maybe" }, "true_false"],
    ["choices missing", { question_text: "Q", correct_answer: "A" }, "multiple_choice"],
    ["pairs missing", { question_text: "Q", correct_answer: "A" }, "matching"],
  ])("rejects a question with %s", (_label, raw, type) => {
    expect(toQuestionContent(raw, type)).toBeNull();
  });

  it.each([
    ["Paris", "Paris"],
    [" paris ", "Paris"],
    ["Paris.", "Paris"],
    ["B", "Paris"],
    ["Option B", "Paris"],
    ["(b)", "Paris"],
    ["B) Paris", "Paris"],
    ["A) Paris", "Paris"], // the text wins over a wrong label
    ["Lyon", null],
    ["E", null],
    ["The answer is B", null],
  ])("resolves the multiple-choice key %j to %j", (key, expected) => {
    const raw = { question_text: "Q", options: ["Rome", "Paris", "Berlin", "Madrid"], correct_answer: key };
    const content = toQuestionContent(raw, "multiple_choice");
    expect(content?.correctAnswer ?? null).toBe(expected);
    if (content) {
      const marks = { questionType: "multiple_choice" as const, positiveMarks: "1", negativeMarks: "0.25" };
      expect(deterministicGrade({ ...marks, ...content }, "Paris").score).toBe(1);
      expect(deterministicGrade({ ...marks, ...content }, "Rome").score).toBe(-0.25);
    }
  });

  it("does not confuse options that look like labels, or guess between duplicates", () => {
    expect(resolveChoiceKey(["C", "A", "B", "D"], "A")).toBe("A");
    expect(resolveChoiceKey(["-5", "5", "0.5", "50"], "-5")).toBe("-5");
    expect(resolveChoiceKey(["A) Rome", "B) Paris"], "B")).toBe("B) Paris");
    expect(resolveChoiceKey(["A) Rome", "B) Paris"], "Paris")).toBe("B) Paris");
    expect(resolveChoiceKey(["Paris", "Paris."], "paris!")).toBeNull();
  });

  it("rejects placeholders the parser adds for missing or empty AI output", () => {
    const parsed = parseUnifiedAssignmentQuestionsFromAI(
      JSON.stringify({ questions: [{ question_text: "Real?", correct_answer: "Yes" }, { correct_answer: "x" }] }),
      [{ questionType: "short_answer", questionCount: 3 }]
    );
    expect(parsed.map((q) => toQuestionContent(q, "short_answer") !== null)).toEqual([true, false, false]);
  });
});
