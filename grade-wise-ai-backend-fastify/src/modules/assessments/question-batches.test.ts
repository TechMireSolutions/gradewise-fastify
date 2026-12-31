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
  it.each([["en", [20, 20, 20]], ["ur", [8, 8, 8, 8, 8, 8, 8, 4]], ["all", Array(15).fill(4)]])(
    "asks for a long exam in parts that fit one reply (%s)",
    (language, expected) => {
      expect(sizes(planQuestions([block(30), block(30)], [], "", language))).toEqual(expected);
    }
  );

  it("gives every question its number, block and page", () => {
    const blocks = [block(8), block(4, { questionType: "matching" })];
    const groups = planQuestions(blocks, makeBook(12), "", "en");
    expect(sizes(groups)).toEqual([10, 2]);
    expect(groups.flat().map(({ index, page }) => [index, page?.pageNumber])).toEqual(
      Array.from({ length: 12 }, (_, i) => [i, i + 1])
    );
    expect(groups[0]?.[8]?.block).toBe(blocks[1]);
  });

  it("connects the last two questions with another chapter when asked, or when the chapters are known", () => {
    for (const groups of [
      planQuestions([block(6)], makeBook(6), "Compare the chapters", "en"),
      planQuestions([block(6)], makeBook(6, { bookIdentity }), "", "en"),
    ]) {
      expect(connected(groups)).toEqual([false, false, false, false, true, true]);
      const last = groups[0]?.[5];
      expect(last?.connectWith).not.toBe("chapter_map");
      expect((last?.connectWith as SourcePage).chapterIndex).not.toBe(last?.page?.chapterIndex);
    }
    expect(connected(planQuestions([block(6)], makeBook(6), "", "en"))).not.toContain(true);
  });

  it("connects chapters only for the block that asks for it", () => {
    const groups = planQuestions([block(3, { instructions: "Compare two chapters" }), block(3)], makeBook(6), "", "en");
    expect(connected(groups)).toEqual([false, true, true, false, false, false]);
  });

  it("never connects a question with a page outside its block's range", () => {
    const groups = planQuestions([block(3), block(1, { pageFrom: 4, pageTo: 4 })], makeBook(4, { bookIdentity }), "", "en");
    expect(groups[0]?.[3]?.connectWith).toBeUndefined();
  });
});

it("recognises instructions that ask for connections", () => {
  expect(asksForConnections("Include cross-chapter synthesis questions")).toBe(true);
  expect(asksForConnections("Focus on definitions")).toBe(false);
  expect(asksForConnections(null)).toBe(false);
});
