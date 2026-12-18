import { describe, it, expect } from "vitest";
import {
  buildBlockPrompt,
  buildUnifiedAssignmentPrompt,
  normalizeQuestionsForBlocks,
  normalizeRubricPoints,
  parseQuestionsFromAI,
} from "./question-generation.js";

/** The example JSON shown to the model, which is what it copies. */
function blockSchema(prompt: string): unknown {
  const match = prompt.match(/\[\s*\{[\s\S]*?\}\s*\]/);
  if (!match) throw new Error("no schema in prompt");
  return JSON.parse(match[0]);
}

function unifiedSchema(prompt: string): unknown {
  const start = prompt.indexOf('{\n  "questions"');
  const end = prompt.lastIndexOf("}") + 1;
  return JSON.parse(prompt.slice(start, end));
}

describe("question prompts only ask for fields the app keeps", () => {
  const types = ["multiple_choice", "true_false", "matching", "short_answer", "fill_in_the_blank", "unknown"];

  it.each(types)("block prompt for %s shows valid JSON without marks or duration", (questionType) => {
    for (const lang of ["en", "ur", "ar", "fa", "all"]) {
      const prompt = buildBlockPrompt({ questionType, questionCount: 1, numOptions: 4 }, "", "Page text", lang);
      const [question] = blockSchema(prompt) as Array<Record<string, unknown>>;
      expect(question).toHaveProperty("question_text");
      expect(question).not.toHaveProperty("positive_marks");
      expect(question).not.toHaveProperty("negative_marks");
      expect(question).not.toHaveProperty("duration_per_question");
    }
  });

  it.each(["en", "ur", "ar", "fa", "all"])("unified prompt (%s) has no answer key, instructions or marks", (lang) => {
    const prompt = buildUnifiedAssignmentPrompt(
      [{ questionType: "multiple_choice", questionCount: 2 }],
      "",
      "Reference text",
      lang,
      "English"
    );
    const schema = unifiedSchema(prompt) as { questions: Array<Record<string, unknown>> };
    expect(Object.keys(schema)).toEqual(["questions"]);
    const [question] = schema.questions;
    expect(question).toHaveProperty("correct_answer");
    expect(question).not.toHaveProperty("positive_marks");
    expect(question).not.toHaveProperty("duration_per_question");
    if (lang === "all") expect(question).toHaveProperty("translations");
    expect(prompt).not.toContain("Multilingual Reference Instruction");
  });
});

describe("frozen rubric generation", () => {
  it.each(["short_answer", "fill_in_the_blank"])(
    "block prompt for %s asks for referenceAnswer and rubricPoints",
    (questionType) => {
      const prompt = buildBlockPrompt({ questionType, questionCount: 1 }, "", "Page text", "en");
      const [question] = blockSchema(prompt) as Array<Record<string, unknown>>;
      expect(question).toHaveProperty("referenceAnswer");
      expect(question).toHaveProperty("rubricPoints");
      expect(Array.isArray(question?.["rubricPoints"])).toBe(true);
    }
  );

  it("does not add rubric fields to multiple-choice block prompts", () => {
    const prompt = buildBlockPrompt({ questionType: "multiple_choice", questionCount: 1 }, "", "Page text", "en");
    const [question] = blockSchema(prompt) as Array<Record<string, unknown>>;
    expect(question).not.toHaveProperty("rubricPoints");
  });

  it("includes referenceAnswer and rubricPoints in the unified prompt schema", () => {
    const prompt = buildUnifiedAssignmentPrompt(
      [{ questionType: "short_answer", questionCount: 2 }],
      "",
      "Reference text",
      "en",
      "English"
    );
    const schema = unifiedSchema(prompt) as { questions: Array<Record<string, unknown>> };
    expect(schema.questions[0]).toHaveProperty("referenceAnswer");
    expect(schema.questions[0]).toHaveProperty("rubricPoints");
  });

  it("parses and normalizes rubricPoints from AI output", () => {
    const parsed = parseQuestionsFromAI(
      JSON.stringify([
        {
          question_text: "Explain X.",
          correct_answer: "Because Y.",
          rubric_points: [
            "1. Mentions X (1 pt)",
            "Mentions X (1 pt)",
            "Explains Y (2 pts)",
          ],
        },
      ]),
      "short_answer"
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
          chunkId: "C1",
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
    expect(normalized[0]?.["chunkId"]).toBe("C1");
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
