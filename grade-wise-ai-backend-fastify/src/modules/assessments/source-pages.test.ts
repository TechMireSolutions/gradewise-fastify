import { describe, it, expect } from "vitest";
import {
  assignPagesToBlocks,
  formatPageLabel,
  pickStratifiedDistinct,
  type SourcePage,
} from "./source-pages.js";
import { CHARS_PER_QUESTION, splitWebPage } from "./content-chunks.js";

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

describe("assignPagesToBlocks without page ranges", () => {
  const assign = (pages: SourcePage[], questionCount: number, random?: () => number) =>
    assignPagesToBlocks(pages, [{ questionCount }], random);
  const numbers = (assignments: SourcePage[]) => assignments.map((page) => page.pageNumber);
  /** A page with `count` parts. */
  const longPage = (pageNumber: number, count: number): SourcePage => ({
    pageNumber,
    text: Array.from({ length: count * 60 }, (_, i) => `Fact ${pageNumber}.${i + 100} is true`).join(". ").slice(0, count * 1_100),
  });

  it("spreads 20 questions evenly over a 200-page book", () => {
    const { assignments, coverage } = assign(makeBook(200), 20, seeded(3));
    expect(coverage).toEqual({ unit: "pages", available: 200, used: 20, questionsRequested: 20 });
    numbers(assignments).forEach((page, stratum) => {
      expect(page).toBeGreaterThan(stratum * 10);
      expect(page).toBeLessThanOrEqual((stratum + 1) * 10);
    });
  });

  it("uses every page once when pages equal questions, and skips those without text", () => {
    expect(numbers(assign(makeBook(5), 5).assignments)).toEqual([1, 2, 3, 4, 5]);
    const pages = makeBook(4);
    pages[1] = { pageNumber: 2, text: "   " };
    const { assignments, coverage } = assign(pages, 3);
    expect(numbers(assignments)).toEqual([1, 3, 4]);
    expect(coverage.available).toBe(3);
  });

  it("sends only a part of a long page, and not always the same one", () => {
    const texts = new Set(
      [0, 0.5, 0.99].map((value) => assign([longPage(1, 3), longPage(2, 3)], 2, () => value).assignments[0]?.text)
    );
    expect(texts.size).toBe(3);
    for (const text of texts) expect(text?.length).toBeLessThanOrEqual(CHARS_PER_QUESTION);
  });

  it("uses other parts of the same pages before any part twice", () => {
    const { assignments, coverage } = assign([longPage(1, 1), longPage(2, 5)], 5, seeded(2));
    expect(new Set(assignments.map((part) => part.text)).size).toBe(5);
    expect(numbers(assignments)).toEqual([1, 2, 2, 2, 2]);
    expect(coverage).toEqual({ unit: "parts", available: 6, used: 5, questionsRequested: 5 });
  });

  it("repeats parts evenly, with a warning, when there are too few", () => {
    const { assignments, coverage } = assign(makeBook(3), 7);
    const uses = [1, 2, 3].map((n) => numbers(assignments).filter((number) => number === n).length);
    expect(uses.reduce((sum, n) => sum + n)).toBe(7);
    for (const n of uses) expect([2, 3]).toContain(n);
    expect(coverage.used).toBe(3);
    expect(coverage.warning).toContain("about 3 separate questions, but 7 are needed");
  });

  it("avoids nearly empty pages while there are enough others", () => {
    const pages = [{ pageNumber: 1, text: "Biology" }, ...[2, 3, 4].map((n) => longPage(n, 1))];
    expect(numbers(assign(pages, 3).assignments)).toEqual([2, 3, 4]);
    expect(numbers(assign(pages, 4).assignments)).toEqual([1, 2, 3, 4]);
  });

  it("returns nothing without readable pages", () => {
    const { assignments, coverage } = assign([], 10);
    expect(assignments).toEqual([]);
    expect(coverage.warning).toBeUndefined();
  });

  it("uses the whole of a long web page", () => {
    const { assignments, coverage } = assign(splitWebPage("Site", longPage(1, 30).text), 10, seeded(5));
    expect(coverage).toMatchObject({ unit: "parts", used: 10 });
    expect(coverage.available).toBeGreaterThanOrEqual(28);
    expect(assignments.at(-1)?.pageNumber).toBeGreaterThan(25);
    expect(formatPageLabel({ pageNumber: 2, text: "", sourceName: "Site", isWebPage: true }, true)).toBe('Web page, part 2 of "Site"');
  });
});
