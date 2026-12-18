import { describe, it, expect } from "vitest";
import {
  annotateSourcePages,
  assignPagesToQuestions,
  buildBatchedPagesContext,
  buildBookIdentityPrompt,
  buildPagedContext,
  buildSinglePageContext,
  countTotalQuestions,
  formatBookIdentityCard,
  MAX_CHAPTER_MAP_CHARS,
  normalizeBookIdentityCard,
  parseBookIdentityCard,
  pickRandomDistinct,
  pickStratifiedDistinct,
  selectBookIdentitySource,
  type BookIdentityCard,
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

  it("shows the section breadcrumb for annotated pages", () => {
    const book = makeBook(2);
    const annotated = annotateSourcePages([
      { ...book[0], sectionBreadcrumb: "Ch. 1 – Intro" } as SourcePage,
      { ...book[1], sectionBreadcrumb: "Ch. 1 – Intro > Details" } as SourcePage,
    ]);
    const text = buildPagedContext(annotated);
    expect(text).toContain("[SECTION] Ch. 1 – Intro");
    expect(text).toContain("[SECTION] Ch. 1 – Intro > Details");
  });
});

describe("annotateSourcePages (deterministic section metadata)", () => {
  it("tracks chapter and section headings across pages", () => {
    const pages: SourcePage[] = [
      { pageNumber: 1, sourceName: "DB Book", text: "Chapter 7: Transactions\nDatabases keep..." },
      { pageNumber: 2, sourceName: "DB Book", text: "7.2 Weak Isolation Levels\nSerializable..." },
      { pageNumber: 3, sourceName: "DB Book", text: "Just more prose without headings." },
    ];
    const annotated = annotateSourcePages(pages);

    expect(annotated[0]?.sectionBreadcrumb).toBe("Ch. 7 – Transactions");
    expect(annotated[0]?.chapterIndex).toBe(6);
    expect(annotated[1]?.sectionBreadcrumb).toBe(
      "Ch. 7 – Transactions > Weak Isolation Levels"
    );
    expect(annotated[1]?.chapterIndex).toBe(6);
    // Pages without their own heading inherit the current trail.
    expect(annotated[2]?.sectionBreadcrumb).toBe(
      "Ch. 7 – Transactions > Weak Isolation Levels"
    );
    expect(annotated[2]?.chapterIndex).toBe(6);
  });

  it("keeps heading state separate per document", () => {
    const annotated = annotateSourcePages([
      { pageNumber: 1, sourceName: "Book A", text: "Chapter 1: Alpha\nA body" },
      { pageNumber: 1, sourceName: "Book B", text: "Chapter 1: Beta\nB body" },
      { pageNumber: 2, sourceName: "Book B", text: "1.1 Beta Section\nMore B" },
    ]);

    expect(annotated[0]?.sectionBreadcrumb).toBe("Ch. 1 – Alpha");
    expect(annotated[1]?.sectionBreadcrumb).toBe("Ch. 1 – Beta");
    expect(annotated[2]?.sectionBreadcrumb).toBe("Ch. 1 – Beta > Beta Section");
  });

  it("ignores table-of-contents pages and handles markdown headings", () => {
    const annotated = annotateSourcePages([
      {
        pageNumber: 1,
        sourceName: "Book",
        text: "Table of Contents\nChapter 1: One .... 3\nChapter 2: Two .... 9",
      },
      { pageNumber: 2, sourceName: "Book", text: "# Chapter 1: One\nIntro text" },
      { pageNumber: 3, sourceName: "Book", text: "## 1.1 First Section\nBody text" },
    ]);

    expect(annotated[0]?.sectionBreadcrumb).toBeUndefined();
    expect(annotated[0]?.chapterIndex).toBeUndefined();
    expect(annotated[1]?.sectionBreadcrumb).toBe("Ch. 1 – One");
    expect(annotated[2]?.sectionBreadcrumb).toBe("Ch. 1 – One > First Section");
  });

  it("does not reset the section when a running chapter header repeats", () => {
    const annotated = annotateSourcePages([
      { pageNumber: 1, sourceName: "Book", text: "Chapter 3: Deep Dive\n3.1 First Topic\nBody" },
      { pageNumber: 2, sourceName: "Book", text: "Chapter 3: Deep Dive\nMore body" },
    ]);

    expect(annotated[0]?.sectionBreadcrumb).toBe("Ch. 3 – Deep Dive > First Topic");
    expect(annotated[1]?.sectionBreadcrumb).toBe("Ch. 3 – Deep Dive > First Topic");
  });

  it("numbers chapters sequentially when headings have no numeric marker", () => {
    const annotated = annotateSourcePages([
      { pageNumber: 1, sourceName: "Book", text: "# Introduction\nBody" },
      { pageNumber: 2, sourceName: "Book", text: "# Methods\nBody" },
    ]);

    expect(annotated[0]?.sectionBreadcrumb).toBe("Introduction");
    expect(annotated[0]?.chapterIndex).toBe(0);
    expect(annotated[1]?.sectionBreadcrumb).toBe("Methods");
    expect(annotated[1]?.chapterIndex).toBe(1);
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

describe("Book Identity Card helpers", () => {
  it("sends only the ToC, first two and last two pages to the card prompt", () => {
    const pages: SourcePage[] = Array.from({ length: 60 }, (_, i) => ({
      pageNumber: i + 1,
      sourceName: "Book",
      text: i === 3 ? "Table of Contents\nChapter 1 .... 2" : `PAGE-${i + 1}-CONTENT`,
    }));

    const selected = selectBookIdentitySource(pages);
    expect(selected.map((p) => p.pageNumber).sort((a, b) => a - b)).toEqual([1, 2, 4, 59, 60]);
    expect(selected.map((p) => p.text).join("\n")).not.toContain("PAGE-30-CONTENT");

    const prompt = buildBookIdentityPrompt("My Book", selected);
    expect(prompt).toContain("My Book");
    expect(prompt).toContain("coreThesis");
    expect(prompt).toContain("chapterMap");
    expect(prompt).toContain("PAGE-1-CONTENT");
    expect(prompt).toContain("PAGE-60-CONTENT");
    expect(prompt).not.toContain("PAGE-30-CONTENT");
  });

  it("parses a fenced JSON card and normalizes its fields", () => {
    const raw = `Here is the card:\n\`\`\`json\n${JSON.stringify({
      title: "Book",
      coreThesis: "Thesis sentence one. Thesis sentence two.",
      keyTerms: ["a", "A", "b"],
      chapterMap: [{ chapter: "Ch. 1", summary: "First" }],
    })}\n\`\`\``;

    const card = parseBookIdentityCard(raw, "Fallback");
    expect(card?.title).toBe("Book");
    expect(card?.coreThesis).toBe("Thesis sentence one. Thesis sentence two.");
    expect(card?.keyTerms).toEqual(["a", "b"]);
    expect(card?.chapterMap).toEqual([{ chapter: "Ch. 1", summary: "First" }]);
  });

  it("returns null for unusable responses and falls back to the resource title", () => {
    expect(parseBookIdentityCard("not json")).toBeNull();
    expect(parseBookIdentityCard(JSON.stringify({ title: "No thesis" }))).toBeNull();
    expect(normalizeBookIdentityCard({ coreThesis: "Thesis only" }, "Resource title")?.title).toBe(
      "Resource title"
    );
  });

  it("caps key terms at 10 and keeps the chapter map within ~250 tokens", () => {
    const card = normalizeBookIdentityCard({
      title: "Big Book",
      coreThesis: "A thesis.",
      keyTerms: Array.from({ length: 15 }, (_, i) => `term-${i}`),
      chapterMap: Array.from({ length: 30 }, (_, i) => ({
        chapter: `Chapter ${i + 1}`,
        summary: "x".repeat(200),
      })),
    });

    expect(card?.keyTerms).toHaveLength(10);
    expect(card?.chapterMap.length).toBeGreaterThan(0);
    const mapChars =
      card!.chapterMap.reduce(
        (sum, entry) => sum + entry.chapter.length + 2 + entry.summary.length,
        0
      ) + Math.max(0, card!.chapterMap.length - 1);
    expect(mapChars).toBeLessThanOrEqual(MAX_CHAPTER_MAP_CHARS);
  });

  it("renders the card as a compact prompt block", () => {
    const text = formatBookIdentityCard(makeCard());
    expect(text).toContain("[BOOK CARD]");
    expect(text).toContain("Title: Designing Data-Intensive Applications");
    expect(text).toContain("Core thesis:");
    expect(text).toContain("Key terms: replication, partitioning, transactions");
    expect(text).toContain("- Ch. 7 – Transactions: ACID and isolation levels.");
    expect(text).toContain("[/BOOK CARD]");
  });
});

describe("buildSinglePageContext with Book Identity", () => {
  it("puts the book card once at the top and only breadcrumb + body for the page", () => {
    const card = makeCard();
    const page: SourcePage = {
      pageNumber: 42,
      sourceName: "Book",
      text: "BODY TEXT FOR PAGE 42",
      sectionBreadcrumb: "Ch. 7 – Transactions > Weak Isolation Levels",
      bookIdentity: card,
    };

    const context = buildSinglePageContext(page);
    expect(context.match(/\[BOOK CARD\]/g)).toHaveLength(1);
    expect(context.indexOf("[BOOK CARD]")).toBeLessThan(context.indexOf("BODY TEXT FOR PAGE 42"));
    expect(context).toContain("[SECTION] Ch. 7 – Transactions > Weak Isolation Levels");
    expect(context).toContain('=== Page 42 of "Book" ===');
  });

  it("omits the card when the page has no identity", () => {
    const page: SourcePage = { pageNumber: 1, text: "ONLY PAGE TEXT" };
    const context = buildSinglePageContext(page);
    expect(context).not.toContain("[BOOK CARD]");
    expect(context).toContain("ONLY PAGE TEXT");
  });
});

describe("buildBatchedPagesContext", () => {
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
