import { describe, expect, it } from "vitest";
import { assignPagesToBlocks, type SourcePage } from "./source-pages.js";

const makeBook = (count: number): SourcePage[] =>
  Array.from({ length: count }, (_, i) => ({ pageNumber: i + 1, text: `Text ${i + 1}` }));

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
