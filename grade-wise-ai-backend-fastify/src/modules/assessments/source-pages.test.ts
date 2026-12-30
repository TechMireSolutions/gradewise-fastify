import { describe, it, expect } from "vitest";
import {
  assignPagesToQuestions,
  buildBatchedPagesContext,
  countTotalQuestions,
  pickStratifiedDistinct,
  type SourcePage,
} from "./source-pages.js";
import { type BookIdentityCard } from "./book-identity-card.js";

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

describe("pickStratifiedDistinct", () => {
  it("picks one random item from every contiguous stratum", () => {
    const items = Array.from({ length: 200 }, (_, i) => i);
    const picked = pickStratifiedDistinct(items, 20, seeded(9));

    expect(picked).toHaveLength(20);
    expect(new Set(picked).size).toBe(20);
    expect([...picked].sort((a, b) => a - b)).toEqual(picked);
    picked.forEach((value, stratum) => {
      expect(value).toBeGreaterThanOrEqual(stratum * 10);
      expect(value).toBeLessThan((stratum + 1) * 10);
    });
  });

  it("returns every item when the count covers the list", () => {
    expect(pickStratifiedDistinct([1, 2, 3], 3)).toEqual([1, 2, 3]);
    expect(pickStratifiedDistinct([1, 2, 3], 10)).toEqual([1, 2, 3]);
    expect(pickStratifiedDistinct([1, 2, 3], 0)).toEqual([]);
  });

  it("is random within each stratum but still covers the whole book", () => {
    const items = Array.from({ length: 100 }, (_, i) => i);
    const firstStratumPicks = new Set<number>();
    for (let seed = 1; seed <= 100; seed++) {
      // A well-mixed PRNG so the first draw varies with the seed.
      const random = (() => {
        let state = seed >>> 0;
        return () => {
          state = (state + 0x6d2b79f5) >>> 0;
          let t = state;
          t = Math.imul(t ^ (t >>> 15), t | 1);
          t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
          return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
        };
      })();
      const picked = pickStratifiedDistinct(items, 10, random);
      firstStratumPicks.add(picked[0] as number);
    }
    expect(firstStratumPicks.size).toBeGreaterThan(5);
    expect(Math.max(...firstStratumPicks)).toBeLessThan(10);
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

  it("spreads 20 questions evenly across a 200-page book", () => {
    const { assignments, coverage } = assignPagesToQuestions(makeBook(200), 20, seeded(3));

    expect(assignments).toHaveLength(20);
    expect(new Set(assignments.map((p) => p.pageNumber)).size).toBe(20);
    expect(coverage.onePagePerQuestion).toBe(true);
    assignments.forEach((page, stratum) => {
      const index = page.pageNumber - 1;
      expect(index).toBeGreaterThanOrEqual(stratum * 10);
      expect(index).toBeLessThan((stratum + 1) * 10);
    });
  });
});

function makeCard(overrides: Partial<BookIdentityCard> = {}): BookIdentityCard {
  return {
    title: "Designing Data-Intensive Applications",
    coreThesis: "Data systems trade consistency against availability. Good design starts from those trade-offs.",
    keyTerms: ["replication", "partitioning", "transactions"],
    chapterMap: [{ chapter: "Ch. 7 – Transactions", summary: "ACID and isolation levels." }],
    ...overrides,
  };
}

describe("buildBatchedPagesContext", () => {
  it("names the source PDF when pages come from several PDFs", () => {
    const [a] = makeBook(1, "Physics");
    const [b] = makeBook(1, "Chemistry");
    const text = buildBatchedPagesContext(null, [a, b] as SourcePage[]);
    expect(text).toContain('Page 1 of "Physics"');
    expect(text).toContain('Page 1 of "Chemistry"');
  });

  it("caps very long pages and includes a reused page once", () => {
    const giant: SourcePage = { pageNumber: 1, text: "A".repeat(100_000) };
    const text = buildBatchedPagesContext(null, [giant, giant]);
    expect(text.length).toBeLessThan(4_000);
    expect(text.match(/=== Page 1 ===/g)).toHaveLength(1);
  });

  it("includes the card once at the top and a breadcrumb for every page", () => {
    const card = makeCard();
    const pages: SourcePage[] = [
      {
        pageNumber: 1,
        sourceName: "Book",
        text: "ALPHA PAGE TEXT",
        sectionBreadcrumb: "Ch. 1 – Intro",
        bookIdentity: card,
      },
      {
        pageNumber: 2,
        sourceName: "Book",
        text: "BETA PAGE TEXT",
        sectionBreadcrumb: "Ch. 1 – Intro > Details",
        bookIdentity: card,
      },
    ];

    const context = buildBatchedPagesContext(card, pages);
    expect(context.match(/\[BOOK CARD\]/g)).toHaveLength(1);
    expect(context.match(/\[SECTION\]/g)).toHaveLength(2);
    expect(context.indexOf("[BOOK CARD]")).toBeLessThan(context.indexOf("ALPHA PAGE TEXT"));
    expect(context).toContain("ALPHA PAGE TEXT");
    expect(context).toContain("BETA PAGE TEXT");
  });

  it("deduplicates repeated pages and includes each distinct book card once", () => {
    const cardA = makeCard({ title: "Book A" });
    const cardB = makeCard({ title: "Book B" });
    const pageA: SourcePage = { pageNumber: 1, sourceName: "A", text: "A TEXT", bookIdentity: cardA };
    const pageB: SourcePage = { pageNumber: 1, sourceName: "B", text: "B TEXT", bookIdentity: cardB };

    const context = buildBatchedPagesContext([cardA, cardB, cardA], [pageA, pageA, pageB]);
    expect(context.match(/\[BOOK CARD\]/g)).toHaveLength(2);
    expect(context.match(/A TEXT/g)).toHaveLength(1);
    expect(context.match(/B TEXT/g)).toHaveLength(1);
  });

  it("can derive the card from the pages when none is passed explicitly", () => {
    const card = makeCard();
    const context = buildBatchedPagesContext(undefined, [
      { pageNumber: 1, text: "PAGE ONE", bookIdentity: card },
    ]);
    expect(context.match(/\[BOOK CARD\]/g)).toHaveLength(1);
    expect(context).toContain("PAGE ONE");
  });
});
