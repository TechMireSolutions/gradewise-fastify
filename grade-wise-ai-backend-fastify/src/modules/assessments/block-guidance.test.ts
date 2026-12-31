import { describe, expect, it } from "vitest";
import { buildPageQuestionBatches } from "./page-question-batches.js";
import { buildBlockPrompt, buildUnifiedAssignmentPrompt, type QuestionBlockLike } from "./question-prompts.js";
import { assignPagesToBlocks, type SourcePage } from "./source-pages.js";

const LANGUAGES = ["en", "ur", "ar", "fa", "all"];
const makeBook = (count: number, extra: Partial<SourcePage> = {}): SourcePage[] =>
  Array.from({ length: count }, (_, i) => ({ pageNumber: i + 1, text: `Text ${i + 1}`, ...extra }));

const plain: QuestionBlockLike = { questionType: "multiple_choice", questionCount: 3, numOptions: 4 };
const guided: QuestionBlockLike = {
  questionType: "short_answer",
  questionCount: 2,
  instructions: "Use hospital case studies",
  difficulty: "hard",
};
const empty = { instructions: null, difficulty: null, pageFrom: null, pageTo: null };

const buildAll = (blocks: QuestionBlockLike[], language: string) => [
  buildUnifiedAssignmentPrompt(blocks, "Be fair", "Context", language, "Label"),
  ...blocks.map((block) => buildBlockPrompt(block, "Be fair", "Context", language, "Label")),
  ...buildPageQuestionBatches(blocks, makeBook(5), "Be fair", language).map((batch) => batch.prompt),
];

describe("a block's own guidance in prompts", () => {
  it.each(LANGUAGES)("says nothing in %s when a block has none", (language) => {
    const prompts = buildAll([{ ...plain, ...empty }], language);
    expect(prompts).toEqual(buildAll([plain], language));
    for (const prompt of prompts) expect(prompt).not.toMatch(/guidance/i);
  });

  it.each(LANGUAGES)("is tied to its own questions in %s", (language) => {
    const [unified, plainPrompt, guidedPrompt, batch] = buildAll([plain, guided], language);
    const text = 'Instructions: "Use hospital case studies"';
    expect(unified).toMatch(new RegExp(`Guidance for section 2 only: Difficulty hard.*${text}`));
    expect(unified).not.toContain("Guidance for section 1");
    expect(plainPrompt).not.toContain(text);
    expect(guidedPrompt).toContain(text);
    expect(batch).toMatch(new RegExp(`- C4, C5: Difficulty hard.*${text}`));
    expect(batch?.split(text)).toHaveLength(2);
    for (const prompt of [unified, plainPrompt, guidedPrompt, batch]) expect(prompt).toContain("Be fair");
  });

  it("does not ask for a mix of difficulties in one question", () => {
    const mixed = { ...plain, difficulty: "mixed" };
    expect(buildBlockPrompt(mixed, "", "", "en")).toContain("Difficulty mixed");
    expect(buildBlockPrompt({ ...mixed, questionCount: 1 }, "", "", "en")).not.toContain("Difficulty");
  });

  it("keeps the guidance when one question is asked for again", () => {
    const [batch] = buildPageQuestionBatches([plain, guided], makeBook(5), "", "en");
    expect(batch?.items[0]?.retryPrompt).not.toContain("case studies");
    expect(batch?.items[4]?.retryPrompt).toContain("- C5: Difficulty hard");
  });

  it("links chapters only for the block that asks for it", () => {
    const pages = makeBook(6).map((page, i) => ({ ...page, chapterIndex: i % 2 }));
    const blocks = [{ ...plain, instructions: "Compare two chapters" }, plain];
    const [batch] = buildPageQuestionBatches(blocks, pages, "", "en");
    expect(batch?.items.map((item) => Boolean(item.synthesisWithChunkId))).toEqual([false, true, true, false, false, false]);
  });

  it("never links a question to a page outside its block's range", () => {
    const bookIdentity = { title: "Book", coreThesis: "", keyTerms: [], chapterMap: [{ chapter: "1", summary: "" }] };
    const pages = makeBook(4, { bookIdentity });
    const blocks = [{ ...plain, questionCount: 3 }, { ...plain, questionCount: 1, pageFrom: 4, pageTo: 4 }];
    const last = buildPageQuestionBatches(blocks, pages, "", "en")[0]?.items[3];
    expect(last?.synthesisWithChunkId).toBeUndefined();
    expect(last?.synthesisWithChapterMap).toBeUndefined();
  });
});

describe("assignPagesToBlocks", () => {
  const numbers = (pages: SourcePage[]) => pages.map((page) => page.pageNumber);
  const isBetween = (from: number, to: number) => (page: number) => page >= from && page <= to;

  it("takes each block's questions from its own pages, in block order", () => {
    const { assignments, coverage } = assignPagesToBlocks(makeBook(100), [
      { questionCount: 5 },
      { questionCount: 10, pageFrom: 40, pageTo: 65 },
      { questionCount: 3, pageFrom: 90 },
      { questionCount: 2, pageTo: 5 },
    ]);
    const pages = numbers(assignments);
    expect(pages).toHaveLength(20);
    expect(pages.slice(5, 15).every(isBetween(40, 65))).toBe(true);
    expect(pages.slice(15, 18).every(isBetween(90, 100))).toBe(true);
    expect(pages.slice(18).every(isBetween(1, 5))).toBe(true);
    expect(new Set(pages).size).toBe(20);
    expect(coverage).toMatchObject({ onePagePerQuestion: true, pagesUsed: 20 });
    expect(coverage.warning).toBeUndefined();
  });

  it("does not repeat a page between overlapping ranges while enough remain", () => {
    for (let run = 0; run < 50; run++) {
      const { assignments } = assignPagesToBlocks(makeBook(20), [
        { questionCount: 5, pageFrom: 1, pageTo: 10 },
        { questionCount: 5, pageFrom: 1, pageTo: 5 },
        { questionCount: 10 },
      ]);
      expect(new Set(numbers(assignments)).size).toBe(20);
    }
  });

  it("reuses pages and warns when a range is too small", () => {
    const { assignments, coverage } = assignPagesToBlocks(makeBook(20), [{ questionCount: 4, pageFrom: 7, pageTo: 8 }]);
    expect(numbers(assignments)).toEqual([7, 7, 8, 8]);
    expect(coverage).toMatchObject({ onePagePerQuestion: false, warning: expect.stringContaining("pages 7-8") });
  });

  it("uses the whole PDF and warns when the range has no readable page", () => {
    const { assignments, coverage } = assignPagesToBlocks(makeBook(20), [
      { questionCount: 1 },
      { questionCount: 4, pageFrom: 300, pageTo: 310 },
    ]);
    expect(assignments).toHaveLength(5);
    expect(coverage.warning).toContain("Block 2: the PDF has no readable text on pages 300-310");
  });

  it("has nothing to assign without a PDF", () => {
    expect(assignPagesToBlocks([], [{ questionCount: 4, pageFrom: 2 }]).assignments).toEqual([]);
  });
});
