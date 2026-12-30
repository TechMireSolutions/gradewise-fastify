import { describe, it, expect } from "vitest";
import { type SourcePage } from "./source-pages.js";
import {
  buildBookIdentityPrompt,
  formatBookIdentityCard,
  MAX_CHAPTER_MAP_CHARS,
  normalizeBookIdentityCard,
  parseBookIdentityCard,
  selectBookIdentitySource,
  type BookIdentityCard,
} from "./book-identity-card.js";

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
