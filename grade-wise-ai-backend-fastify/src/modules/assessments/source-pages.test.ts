import { describe, it, expect } from "vitest";
import {
  assignPagesToQuestions,
  buildPagedContext,
  countTotalQuestions,
  pickRandomDistinct,
  type SourcePage,
} from "./source-pages.js";

function makeBook(pageCount: number, sourceName = "Book"): SourcePage[] {
  return Array.from({ length: pageCount }, (_, i) => ({
    pageNumber: i + 1,
    sourceName,
    text: `Page ${i + 1} content`,
  }));
}

/** Small deterministic PRNG so tests can check randomness without flakiness. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe("countTotalQuestions", () => {
  it("sums block counts and defaults to 10 when empty", () => {
    expect(countTotalQuestions([])).toBe(10);
    expect(countTotalQuestions([{ questionCount: 5 }, { questionCount: 3 }])).toBe(8);
  });
});

describe("pickRandomDistinct", () => {
  it("returns the requested number of distinct items in original order", () => {
    const items = Array.from({ length: 100 }, (_, i) => i);
    const picked = pickRandomDistinct(items, 10, seeded(42));

    expect(picked).toHaveLength(10);
    expect(new Set(picked).size).toBe(10);
    expect([...picked].sort((a, b) => a - b)).toEqual(picked);
  });

  it("can pick any page, not only evenly spaced ones", () => {
    const items = Array.from({ length: 100 }, (_, i) => i);
    const seen = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) {
      for (const n of pickRandomDistinct(items, 10, seeded(seed))) seen.add(n);
    }
    expect(seen.size).toBeGreaterThan(90);
  });

  it("never returns more items than exist", () => {
    expect(pickRandomDistinct([1, 2, 3], 10)).toEqual([1, 2, 3]);
    expect(pickRandomDistinct([1, 2, 3], 0)).toEqual([]);
  });
});

describe("assignPagesToQuestions", () => {
  it("gives 10 questions 10 different random pages from a 100-page PDF", () => {
    const { assignments, coverage } = assignPagesToQuestions(makeBook(100), 10, seeded(7));

    expect(assignments).toHaveLength(10);
    expect(new Set(assignments.map((p) => p.pageNumber)).size).toBe(10);
    expect(coverage).toEqual({
      pagesAvailable: 100,
      pagesUsed: 10,
      questionsRequested: 10,
      onePagePerQuestion: true,
    });
  });

  it("uses every page exactly once when pages equal questions", () => {
    const { assignments, coverage } = assignPagesToQuestions(makeBook(5), 5);
    expect(assignments.map((p) => p.pageNumber)).toEqual([1, 2, 3, 4, 5]);
    expect(coverage.onePagePerQuestion).toBe(true);
  });

  it("skips pages without text", () => {
    const pages = makeBook(4);
    pages[1] = { pageNumber: 2, text: "   " };
    const { assignments, coverage } = assignPagesToQuestions(pages, 3);
    expect(assignments.map((p) => p.pageNumber)).toEqual([1, 3, 4]);
    expect(coverage.pagesAvailable).toBe(3);
  });

  it("spreads questions evenly and warns when there are fewer pages than questions", () => {
    const { assignments, coverage } = assignPagesToQuestions(makeBook(3), 7);

    expect(assignments).toHaveLength(7);
    const perPage = new Map<number, number>();
    for (const p of assignments) perPage.set(p.pageNumber, (perPage.get(p.pageNumber) ?? 0) + 1);
    expect([...perPage.keys()].sort()).toEqual([1, 2, 3]);
    for (const n of perPage.values()) expect(n === 2 || n === 3).toBe(true);

    expect(coverage.onePagePerQuestion).toBe(false);
    expect(coverage.pagesUsed).toBe(3);
    expect(coverage.warning).toContain("only 3 readable pages");
    expect(coverage.warning).toContain("7 questions");
  });

  it("returns no assignments when there are no PDF pages", () => {
    const { assignments, coverage } = assignPagesToQuestions([], 10);
    expect(assignments).toEqual([]);
    expect(coverage.warning).toBeUndefined();
  });
});

describe("buildPagedContext", () => {
  it("lists a question-to-page plan and each page once", () => {
    const book = makeBook(100);
    const picked = [book[4], book[41], book[87]] as SourcePage[];
    const text = buildPagedContext(picked);

    expect(text).toContain("STRICT PAGE RULE");
    expect(text).toContain("- Question 1 → Page 5");
    expect(text).toContain("- Question 2 → Page 42");
    expect(text).toContain("- Question 3 → Page 88");
    expect(text).toContain("=== Page 42 ===\nPage 42 content");
    expect(text).not.toContain("Page 6 content");
  });

  it("numbers questions from the given offset for block-level prompts", () => {
    const book = makeBook(10);
    const text = buildPagedContext([book[2], book[6]] as SourcePage[], 4);
    expect(text).toContain("- Question 4 → Page 3");
    expect(text).toContain("- Question 5 → Page 7");
  });

  it("names the source PDF when pages come from several PDFs", () => {
    const a = makeBook(3, "Physics");
    const b = makeBook(3, "Chemistry");
    const text = buildPagedContext([a[0], b[2]] as SourcePage[]);
    expect(text).toContain('Page 1 of "Physics"');
    expect(text).toContain('Page 3 of "Chemistry"');
  });

  it("caps very long pages so the prompt stays within budget", () => {
    const giant: SourcePage = { pageNumber: 1, text: "A".repeat(100_000) };
    const text = buildPagedContext([giant]);
    expect(text.length).toBeLessThan(4_000);
  });

  it("uses the shared-page wording when a page is reused", () => {
    const book = makeBook(1);
    const text = buildPagedContext([book[0], book[0]] as SourcePage[]);
    expect(text).toContain("PAGE RULE");
    expect(text).not.toContain("STRICT PAGE RULE");
    expect(text.match(/=== Page 1 ===/g)).toHaveLength(1);
  });
});
