import { describe, it, expect } from "vitest";
import { buildBlockPrompt, buildUnifiedAssignmentPrompt } from "./question-generation.js";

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
