import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  generateContent: vi.fn(),
}));

vi.mock("../../ai/generate.js", () => ({
  generateContent: mocks.generateContent,
}));

import {
  generateBookIdentityCard,
  getExternalBookIdentity,
  hashSourcePages,
} from "./book-identity.service.js";
import type { SourcePage } from "./source-pages.js";

function makePages(count: number, prefix = "BOOK"): SourcePage[] {
  return Array.from({ length: count }, (_, i) => ({
    pageNumber: i + 1,
    text: `${prefix}-PAGE-${i + 1}-TEXT`,
  }));
}

const generatedJson = JSON.stringify({
  title: "Generated Book",
  coreThesis: "Generated thesis one. Generated thesis two.",
  keyTerms: ["alpha", "beta"],
  chapterMap: [{ chapter: "Ch. 1", summary: "Start of the book." }],
});

describe("book identity helpers", () => {
  beforeEach(() => {
    mocks.generateContent.mockReset();
  });

  it("hashes source pages deterministically", () => {
    const pages = makePages(3);
    expect(hashSourcePages(pages)).toBe(hashSourcePages(makePages(3)));
    expect(hashSourcePages(pages)).not.toBe(hashSourcePages(makePages(3, "OTHER")));
  });

  it("generates from first/last pages and returns a parsed card", async () => {
    mocks.generateContent.mockResolvedValue(generatedJson);
    const result = await generateBookIdentityCard("Book", makePages(10));

    expect(mocks.generateContent).toHaveBeenCalledTimes(1);
    const prompt = mocks.generateContent.mock.calls[0]?.[0] as string;
    expect(prompt).toContain("BOOK-PAGE-1-TEXT");
    expect(prompt).toContain("BOOK-PAGE-10-TEXT");
    expect(prompt).not.toContain("BOOK-PAGE-5-TEXT");

    expect(result).toMatchObject({
      title: "Generated Book",
      coreThesis: "Generated thesis one. Generated thesis two.",
      keyTerms: ["alpha", "beta"],
    });
  });

  it("caches external Drive PDF cards in memory by content hash", async () => {
    mocks.generateContent.mockResolvedValue(generatedJson);
    const pages = makePages(5, "CACHE");

    const first = await getExternalBookIdentity("Cached Book", pages);
    const second = await getExternalBookIdentity("Cached Book", pages);

    expect(mocks.generateContent).toHaveBeenCalledTimes(1);
    expect(first).toEqual(second);
    expect(first?.title).toBe("Generated Book");
  });

  it("forwards an ephemeral provider to the generation call", async () => {
    mocks.generateContent.mockResolvedValue(generatedJson);
    const ephemeralProvider = {
      provider: "gemini" as const,
      apiKey: "AIza-test-key",
      model: "gemini-3.5-flash-lite",
    };

    await generateBookIdentityCard("Book", makePages(5, "PROVIDER"), ephemeralProvider);

    expect(mocks.generateContent.mock.calls[0]?.[1]).toMatchObject({
      ephemeralProvider,
    });
  });

  it("returns null when the provider fails or the response is unusable", async () => {
    mocks.generateContent.mockRejectedValue(new Error("provider down"));
    await expect(generateBookIdentityCard("Book", makePages(5, "FAIL"))).resolves.toBeNull();

    mocks.generateContent.mockResolvedValue("not a json card");
    await expect(generateBookIdentityCard("Book", makePages(5, "BAD"))).resolves.toBeNull();
  });
});
