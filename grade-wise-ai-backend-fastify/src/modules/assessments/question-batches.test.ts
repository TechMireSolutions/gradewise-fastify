import { describe, expect, it } from "vitest";
import type { BookIdentityCard } from "./book-identity-card.js";
import type { QuestionBlockLike } from "./prompts/question-types.js";
import { asksForConnections, planQuestions } from "./question-batches.js";
import type { SourcePage } from "./source-pages.js";

const bookIdentity: BookIdentityCard = {
  title: "Book",
  coreThesis: "Thesis",
  keyTerms: [],
  chapterMap: [{ chapter: "1", summary: "Start" }],
};
const makeBook = (count: number, extra: Partial<SourcePage> = {}): SourcePage[] =>
  Array.from({ length: count }, (_, i) => ({ pageNumber: i + 1, text: `Text ${i + 1}`, chapterIndex: Math.floor(i / 2), ...extra }));
const block = (questionCount: number, extra: Partial<QuestionBlockLike> = {}): QuestionBlockLike => ({
  questionType: "short_answer",
  questionCount,
  ...extra,
});
const sizes = (groups: unknown[][]) => groups.map((group) => group.length);
const connected = (groups: ReturnType<typeof planQuestions>) => groups.flat().map(({ connectWith }) => Boolean(connectWith));

describe("planQuestions", () => {
  it.each([["en", [20, 20, 20]], ["ur", [10, 10, 10, 10, 10, 10]], ["all", [7, 7, 7, 7, 7, 7, 7, 7, 4]]])(
    "asks for a long exam in parts that fit one reply (%s)",
    (language, expected) => {
      expect(sizes(planQuestions({ blocks: [block(30), block(30)], assignments: [], instructions: "", language: language }))).toEqual(expected);
    }
  );

  it("gives every question its number, block and page", () => {
    const blocks = [block(8), block(4, { questionType: "matching" })];
    const groups = planQuestions({ blocks: blocks, assignments: makeBook(12), instructions: "", language: "en" });
    expect(sizes(groups)).toEqual([10, 2]);
    expect(groups.flat().map(({ index, page }) => [index, page?.pageNumber])).toEqual(
      Array.from({ length: 12 }, (_, i) => [i, i + 1])
    );
    expect(groups[0]?.[8]?.block).toBe(blocks[1]);
  });

  it("connects the last two questions with another chapter when asked, or when the chapters are known", () => {
    for (const groups of [
      planQuestions({ blocks: [block(6)], assignments: makeBook(6), instructions: "Compare the chapters", language: "en" }),
      planQuestions({ blocks: [block(6)], assignments: makeBook(6, { bookIdentity }), instructions: "", language: "en" }),
    ]) {
      expect(connected(groups)).toEqual([false, false, false, false, true, true]);
      const last = groups[0]?.[5];
      expect(last?.connectWith).not.toBe("chapter_map");
      expect((last?.connectWith as SourcePage).chapterIndex).not.toBe(last?.page?.chapterIndex);
    }
    expect(connected(planQuestions({ blocks: [block(6)], assignments: makeBook(6), instructions: "", language: "en" }))).not.toContain(true);
  });

  it("connects chapters only for the block that asks for it", () => {
    const groups = planQuestions({ blocks: [block(3, { instructions: "Compare two chapters" }), block(3)], assignments: makeBook(6), instructions: "", language: "en" });
    expect(connected(groups)).toEqual([false, true, true, false, false, false]);
  });

  it("never connects a question with a page outside its block's range", () => {
    const groups = planQuestions({ blocks: [block(3), block(1, { pageFrom: 4, pageTo: 4 })], assignments: makeBook(4, { bookIdentity }), instructions: "", language: "en" });
    expect(groups[0]?.[3]?.connectWith).toBeUndefined();
  });
});

describe("web text", () => {
  const extraText = Array.from({ length: 300 }, (_, i) => `Sentence number ${i} is here.`).join(" ");
  const plan = (count: number, text: string) =>
    planQuestions({ blocks: [block(count)], assignments: [], extraText: text, language: "ur" });

  it("gives each call its own part, and together all of it", () => {
    const parts = plan(30, extraText).map((group) => group[0]?.webText ?? "");
    expect(new Set(parts).size).toBe(3);
    expect(parts.join(" ")).toBe(extraText);
  });

  it("does not cut a short text into crumbs", () => {
    expect(plan(30, "Cells are small.").map((group) => group[0]?.webText)).toEqual(Array(3).fill("Cells are small."));
  });
});

it("recognises instructions that ask for connections", () => {
  expect(asksForConnections("Include cross-chapter synthesis questions")).toBe(true);
  expect(asksForConnections("Focus on definitions")).toBe(false);
  expect(asksForConnections(null)).toBe(false);
});
