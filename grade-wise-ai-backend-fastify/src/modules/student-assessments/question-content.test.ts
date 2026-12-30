import { describe, expect, it } from "vitest";
import { toQuestionContent } from "./question-content.js";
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

  it("rejects placeholders the parser adds for missing or empty AI output", () => {
    const parsed = parseUnifiedAssignmentQuestionsFromAI(
      JSON.stringify({ questions: [{ question_text: "Real?", correct_answer: "Yes" }, { correct_answer: "x" }] }),
      [{ questionType: "short_answer", questionCount: 3 }]
    );
    expect(parsed.map((q) => toQuestionContent(q, "short_answer") !== null)).toEqual([true, false, false]);
  });
});
