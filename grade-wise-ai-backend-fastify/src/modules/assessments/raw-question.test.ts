import { describe, expect, it } from "vitest";
import {
  rawCorrectAnswer,
  rawLeftItems,
  rawQuestionId,
  rawQuestionText,
  rawReferenceAnswer,
  rawRightItems,
  rawRubricPoints,
} from "./raw-question.js";

describe("raw question readers", () => {
  it.each([
    [rawQuestionText, ["question_text", "questionText", "question"]],
    [rawCorrectAnswer, ["correct_answer", "correctAnswer"]],
    [rawReferenceAnswer, ["referenceAnswer", "reference_answer"]],
    [rawRubricPoints, ["rubricPoints", "rubric_points"]],
    [rawLeftItems, ["left_items", "leftItems", "columnA", "left"]],
    [rawRightItems, ["right_items", "rightItems", "columnB", "right"]],
    [rawQuestionId, ["id", "question_id", "questionId"]],
  ] as const)("%o accepts every known spelling", (read, names) => {
    for (const name of names) expect(read({ [name]: "value" })).toBe("value");
    expect(read({})).toBeUndefined();
  });

  it("keeps false and empty answers instead of skipping to another field", () => {
    expect(rawCorrectAnswer({ correct_answer: false, correctAnswer: "True" })).toBe(false);
    expect(rawQuestionText({ question_text: "", question: "Other" })).toBe("");
  });
});
