import { describe, expect, it } from "vitest";
import { getPrintedMatchingColumns } from "./matching-columns.js";
import { LABELS, type PaperQuestion } from "./types.js";

const PAIRS: Record<string, string> = { Cat: "Meow", Dog: "Bark", Cow: "Moo" };

const matching = (overrides: Partial<PaperQuestion> = {}): PaperQuestion => ({
  questionNumber: 1,
  questionText: "Match animals and sounds",
  questionType: "matching",
  leftItems: Object.keys(PAIRS),
  rightItems: Object.values(PAIRS),
  correctAnswer: JSON.stringify(PAIRS),
  marks: 3,
  ...overrides,
});

const expectedKey = (rightItems: string[], letters: string[]) =>
  Object.entries(PAIRS)
    .map(([left, right]) => `${left} -> ${letters[rightItems.indexOf(right)]}. ${right}`)
    .join(" | ");

describe("getPrintedMatchingColumns", () => {
  it("never prints the second column in answer order, and keys the printed letters", () => {
    for (let i = 0; i < 50; i++) {
      const { leftItems, rightItems, answer } = getPrintedMatchingColumns(matching(), LABELS.en!);
      expect(leftItems).toEqual(["Cat", "Dog", "Cow"]);
      expect(rightItems).not.toEqual(["Meow", "Bark", "Moo"]);
      expect([...rightItems].sort()).toEqual(["Bark", "Meow", "Moo"]);
      expect(answer).toBe(expectedKey(rightItems, ["A", "B", "C"]));
    }
  });

  it("mixes extra items in, without a match in the key", () => {
    const extraItems = ["Quack", "Roar"];
    const stored = [JSON.stringify({ leftItems: Object.keys(PAIRS), rightItems: Object.values(PAIRS), extraItems })];
    for (const overrides of [{ extraItems }, { leftItems: undefined, rightItems: undefined, options: stored }]) {
      const { leftItems, rightItems, answer } = getPrintedMatchingColumns(matching(overrides), LABELS.en!);
      expect(leftItems).toHaveLength(3);
      expect([...rightItems].sort()).toEqual(["Bark", "Meow", "Moo", "Quack", "Roar"]);
      expect(answer).toBe(expectedKey(rightItems, ["A", "B", "C", "D", "E"]));
    }
  });

  it("does the same for columns stored as a JSON option", () => {
    const question = matching({
      leftItems: undefined,
      rightItems: undefined,
      options: [JSON.stringify({ leftItems: Object.keys(PAIRS), rightItems: ["Moo", "Meow", "Bark"] })],
    });
    const { rightItems, answer } = getPrintedMatchingColumns(question, LABELS.en!);
    expect(rightItems).not.toEqual(["Meow", "Bark", "Moo"]);
    expect(answer).toBe(expectedKey(rightItems, ["A", "B", "C"]));
  });

  it("uses the letters of the paper's language", () => {
    const { rightItems, answer } = getPrintedMatchingColumns(matching(), LABELS.ur!);
    expect(answer).toBe(expectedKey(rightItems, ["ا", "ب", "ج"]));
  });

  it("keys the rows when no answer was stored, since shuffling hides them", () => {
    const { rightItems, answer } = getPrintedMatchingColumns(
      matching({ correctAnswer: undefined }),
      LABELS.en!
    );
    expect(answer).toBe(expectedKey(rightItems, ["A", "B", "C"]));
  });

  it("prints an answer it cannot read as pairs as written", () => {
    const { answer } = getPrintedMatchingColumns(
      matching({ correctAnswer: "See the teacher's notes" }),
      LABELS.en!
    );
    expect(answer).toBe("See the teacher's notes");
  });
});
