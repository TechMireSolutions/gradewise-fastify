import { describe, expect, it } from "vitest";
import type { BookIdentityCard } from "./book-identity-card.js";
import type { QuestionBlockLike } from "./question-types/types.js";
import { planQuestions } from "./question-batches.js";
import type { SourcePage } from "./source-pages.js";

const bookIdentity: BookIdentityCard = {
  title: "Book",
  coreThesis: "Thesis",
  keyTerms: [],
  chapterMap: [{ chapter: "1", summary: "Start" }],
};
const makeBook = (count: number, extra: Partial<SourcePage> = {}): SourcePage[] =>
  Array.from({ length: count }, (_, i) => ({ pageNumber: i + 1, text: `Text ${i + 1}`, chapterIndex: Math.floor(i / 2), ...extra }));
/** Pages 2 and 5 are about one thing, and 3 and 6 about another. */
const TOPICS = ["", "Chloroplasts absorb sunlight and produce glucose", "Glaciers carve valleys through mountain granite"];
const makeRelatedBook = (count: number, extra: Partial<SourcePage> = {}): SourcePage[] =>
  makeBook(count, extra).map((page, i) => ({ ...page, text: `${TOPICS[i % 3]} Text ${i + 1}` }));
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
      expect(sizes(planQuestions({ blocks: [block(30), block(30)], assignments: [], language: language }))).toEqual(expected);
    }
  );

  it("gives every question its number, block and page", () => {
    const blocks = [block(8), block(4, { questionType: "matching" })];
    const groups = planQuestions({ blocks: blocks, assignments: makeBook(12), language: "en" });
    expect(sizes(groups)).toEqual([10, 2]);
    expect(groups.flat().map(({ index, page }) => [index, page?.pageNumber])).toEqual(
      Array.from({ length: 12 }, (_, i) => [i, i + 1])
    );
    expect(groups[0]?.[8]?.block).toBe(blocks[1]);
  });

  const connect = (...indexes: number[]) => Array.from({ length: 6 }, (_, i) => (indexes.includes(i) ? { isConnected: true } : {}));

  it("connects questions with another chapter only when the instructions ask for it", () => {
    const groups = planQuestions({ blocks: [block(6)], assignments: makeRelatedBook(6), focus: connect(4, 5), language: "en" });
    expect(connected(groups)).toEqual([false, false, false, false, true, true]);
    const last = groups[0]?.[5];
    expect((last?.connectWith as SourcePage).chapterIndex).not.toBe(last?.page?.chapterIndex);
    expect(connected(planQuestions({ blocks: [block(6)], assignments: makeRelatedBook(6, { bookIdentity }), language: "en" }))).not.toContain(true);
  });

  it("never connects a question with a page about something else", () => {
    const plan = (extra: Partial<SourcePage>) =>
      planQuestions({ blocks: [block(6)], assignments: makeBook(6, extra), focus: connect(4, 5), language: "en" }).flat().map(({ connectWith }) => connectWith);
    expect(plan({}).filter(Boolean)).toEqual([]);
    expect(plan({ bookIdentity }).slice(-2)).toEqual(["chapter_map", "chapter_map"]);
  });

  it("gives each question its place in its block and its topic", () => {
    const requests = planQuestions({ blocks: [block(2), block(1)], assignments: makeBook(3), focus: [{}, { topic: "Heat" }, {}], language: "en" }).flat();
    expect(requests.map(({ place, topic }) => [place, topic])).toEqual([[0, undefined], [1, "Heat"], [0, undefined]]);
  });

  it("does not take two pages for related because they quote the same book", () => {
    const quote = "(بحار الانوار علامہ محمد باقر مجلسی)";
    const pages = ["سورہ عصر میں زمانے کی قسم کھائی گئی ہے", "برتن پاک کرنے کے احکام اور طریقے"].map((text, i) => ({ pageNumber: i + 1, text: `${text}\n${quote}`, bookIdentity }));
    expect(connected(planQuestions({ blocks: [block(2)], assignments: pages.map((page) => ({ ...page, bookIdentity: undefined })), focus: connect(0, 1), language: "ur" }))).toEqual([false, false]);
  });

  it("never connects a question with a page outside its block's range", () => {
    const groups = planQuestions({ blocks: [block(3), block(1, { pageFrom: 4, pageTo: 4 })], assignments: makeRelatedBook(4, { bookIdentity }), focus: connect(3), language: "en" });
    expect(groups[0]?.[3]?.connectWith).toBeUndefined();
  });
});
