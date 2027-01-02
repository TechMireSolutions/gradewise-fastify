import { describe, expect, it } from "vitest";
import { QuestionBlockSchema } from "./assessments.schema.js";
import { describeCriterion, splitMarks } from "./marking.js";
import { buildQuestionPrompt } from "./prompts/question-prompt.js";
import { mapBlockForStudent, toBlockRows } from "./question-blocks.service.js";
import type { QuestionBlock } from "../../db/schema.js";

const criteria = [{ key: "facts" as const, weight: 50 }, { name: "Use of examples", weight: 50 }];
const accepts = (questionType: string, marking: unknown) => QuestionBlockSchema.safeParse({ questionType, marking }).success;

describe("the marking rules of a block", () => {
  it("accepts only the setting that its type has", () => {
    expect(accepts("matching", { perPair: true })).toBe(true);
    expect(accepts("fill_in_the_blank", { acceptsSameMeaning: false })).toBe(true);
    expect(accepts("short_answer", { criteria })).toBe(true);
    for (const type of ["matching", "multiple_choice", "short_answer"]) expect(accepts(type, null)).toBe(true);
    expect(accepts("multiple_choice", { perPair: true })).toBe(false);
    expect(accepts("short_answer", { perPair: true })).toBe(false);
    expect(accepts("matching", { perPair: true, criteria })).toBe(false);
  });

  it.each([
    ["no criteria", []],
    ["weights below 100%", [{ key: "facts", weight: 90 }]],
    ["weights with decimals", [{ key: "facts", weight: 99.5 }, { key: "terms", weight: 0.5 }]],
    ["an empty name", [{ name: "  ", weight: 100 }]],
    ["a long name", [{ name: "x".repeat(61), weight: 100 }]],
    ["a long description", [{ name: "Style", weight: 100, description: "x".repeat(201) }]],
    ["an unknown key", [{ key: "style", weight: 100 }]],
    ["a repeated name", [{ name: "Style", weight: 50 }, { name: " style", weight: 50 }]],
    ["six criteria", ["a", "b", "c", "d", "e", "f"].map((name, i) => ({ name, weight: i ? 15 : 25 }))],
  ])("refuses %s", (_what, list) => {
    expect(accepts("short_answer", { criteria: list })).toBe(false);
  });

  it("splits marks into shares that add up exactly", () => {
    const thirds = [34, 33, 33].map((weight, i) => ({ name: String(i), weight }));
    for (const marks of [0.01, 0.07, 1, 2.5, 100]) {
      expect(splitMarks(thirds, marks).reduce((sum, share) => sum + share, 0)).toBeCloseTo(marks, 10);
    }
    expect(splitMarks([50, 30, 20].map((weight, i) => ({ name: String(i), weight })), 2)).toEqual([1, 0.6, 0.4]);
  });

  it("is copied with the block and shown to students, without what the AI is told", () => {
    const block = { questionType: "short_answer", marking: { criteria }, instructions: "SECRET", difficulty: "hard" } as unknown as QuestionBlock;
    expect(toBlockRows([block], 1, 1)[0]?.marking).toEqual({ criteria });
    const shown = mapBlockForStudent(block);
    expect(shown.marking).toEqual({ criteria });
    expect(JSON.stringify(shown)).not.toMatch(/SECRET|hard/);
  });

  it("tells the AI what the answers are marked on", () => {
    const promptFor = (marking: QuestionBlock["marking"]) =>
      buildQuestionPrompt({
        title: "Cells",
        language: "en",
        requests: [{ index: 0, place: 0, block: { questionType: "short_answer", questionCount: 1, positiveMarks: 2, marking } }],
      }).prompt;
    expect(promptFor({ criteria })).toContain("Marked on: Correct facts 50%, Use of examples 50%");
    expect(promptFor({ criteria })).toContain("<first fact to look for>");
    const described = [{ key: "facts" as const, weight: 50, description: "Names both gases" }, { name: "Style", weight: 50 }];
    expect(promptFor({ criteria: described })).toContain("Correct facts 50% (Names both gases), Style 50%");
    expect(described.map(describeCriterion)).toEqual(["Correct facts: Names both gases", "Style"]);
    expect(describeCriterion({ key: "terms", weight: 100 })).toContain("Key terms: it uses");
    expect(promptFor(null)).not.toContain("Marked on:");
    expect(promptFor(null)).toContain("<first thing to look for (marks)>");
  });
});
