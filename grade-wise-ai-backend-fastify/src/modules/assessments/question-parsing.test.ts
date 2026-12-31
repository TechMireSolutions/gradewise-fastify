import { describe, it, expect } from "vitest";
import {
  normalizeQuestionsForBlocks,
  normalizeRubricPoints,
} from "./question-parsing.js";

describe("rubric points of AI questions", () => {
  it("normalizes rubricPoints from AI output", () => {
    const parsed = normalizeQuestionsForBlocks(
      [
        {
          question_text: "Explain X.",
          correct_answer: "Because Y.",
          rubric_points: [
            "1. Mentions X (1 pt)",
            "Mentions X (1 pt)",
            "Explains Y (2 pts)",
          ],
        },
      ],
      [{ questionType: "short_answer", questionCount: 1 }]
    ) as Array<Record<string, unknown>>;

    expect(parsed[0]?.["rubricPoints"]).toEqual([
      "Mentions X (1 pt)",
      "Explains Y (2 pts)",
    ]);
  });

  it("preserves rubricPoints and referenceAnswer through normalization", () => {
    const normalized = normalizeQuestionsForBlocks(
      [
        {
          question: "Explain X.",
          questionType: "short_answer",
          referenceAnswer: "Because Y.",
          rubricPoints: ["Mentions Y (1 pt)", "Explains Z (2 pts)"],
        },
      ],
      [{ questionType: "short_answer", questionCount: 1 }]
    ) as Array<Record<string, unknown>>;

    expect(normalized[0]?.["question_text"]).toBe("Explain X.");
    expect(normalized[0]?.["correct_answer"]).toBe("Because Y.");
    expect(normalized[0]?.["referenceAnswer"]).toBe("Because Y.");
    expect(normalized[0]?.["rubricPoints"]).toEqual([
      "Mentions Y (1 pt)",
      "Explains Z (2 pts)",
    ]);
  });

  it("deduplicates and caps rubric points", () => {
    const points = normalizeRubricPoints(
      Array.from({ length: 15 }, (_, index) => `Point ${index} (1 pt)`)
    );
    expect(points).toHaveLength(10);
    expect(normalizeRubricPoints("")).toBeUndefined();
    expect(normalizeRubricPoints(["", "  ", "Mentions X (1 pt)"])).toEqual(["Mentions X (1 pt)"]);
  });
});
