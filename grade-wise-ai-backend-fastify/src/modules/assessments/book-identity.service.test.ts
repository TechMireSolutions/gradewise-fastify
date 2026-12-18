import { describe, it, expect, vi, beforeEach } from "vitest";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  set: vi.fn(),
  where: vi.fn(),
  generateContent: vi.fn(),
}));

vi.mock("../../db/index.js", async () => {
  const schema = await import("../../db/schema.js");
  return {
    ...schema,
    db: { update: mocks.update },
  };
});

vi.mock("../../ai/generate.js", () => ({
  generateContent: mocks.generateContent,
}));

import {
  ensureResourceBookIdentity,
  hashSourcePages,
} from "./book-identity.service.js";
import type { BookIdentityCard, SourcePage } from "./source-pages.js";

const cachedCard: BookIdentityCard = {
  title: "Cached Book",
  coreThesis: "Cached thesis. Second sentence.",
  keyTerms: ["cached"],
  chapterMap: [{ chapter: "Ch. 1", summary: "Cached chapter." }],
};

function makePages(count: number): SourcePage[] {
  return Array.from({ length: count }, (_, i) => ({
    pageNumber: i + 1,
    text: `BOOK-PAGE-${i + 1}-TEXT`,
  }));
}

const generatedJson = JSON.stringify({
  title: "Generated Book",
  coreThesis: "Generated thesis one. Generated thesis two.",
  keyTerms: ["alpha", "beta"],
  chapterMap: [{ chapter: "Ch. 1", summary: "Start of the book." }],
});

describe("ensureResourceBookIdentity", () => {
  beforeEach(() => {
    mocks.update.mockReset();
    mocks.set.mockReset();
    mocks.where.mockReset();
    mocks.generateContent.mockReset();
    mocks.update.mockReturnValue({ set: mocks.set });
    mocks.set.mockReturnValue({ where: mocks.where });
    mocks.where.mockResolvedValue(undefined);
  });

  it("returns the cached card without calling the LLM when the hash matches", async () => {
    const pages = makePages(4);
    const result = await ensureResourceBookIdentity(
      {
        id: 1,
        name: "Cached Book",
        bookIdentity: cachedCard,
        bookIdentityHash: hashSourcePages(pages),
      },
      pages
    );

    expect(result).toEqual(cachedCard);
    expect(mocks.generateContent).not.toHaveBeenCalled();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("reuses a legacy cached card that has no content hash", async () => {
    const result = await ensureResourceBookIdentity(
      { id: 2, name: "Cached Book", bookIdentity: cachedCard, bookIdentityHash: null },
      makePages(4)
    );

    expect(result).toEqual(cachedCard);
    expect(mocks.generateContent).not.toHaveBeenCalled();
  });

  it("generates once from first/last pages and caches the card with the content hash", async () => {
    const pages = makePages(10);
    mocks.generateContent.mockResolvedValue(generatedJson);

    const result = await ensureResourceBookIdentity(
      { id: 3, name: "Book", bookIdentity: null, bookIdentityHash: null },
      pages
    );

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
    expect(mocks.set).toHaveBeenCalledWith(
      expect.objectContaining({
        bookIdentity: expect.objectContaining({ title: "Generated Book" }),
        bookIdentityHash: hashSourcePages(pages),
      })
    );
    expect(mocks.where).toHaveBeenCalledTimes(1);
  });

  it("regenerates when the resource content hash changed", async () => {
    mocks.generateContent.mockResolvedValue(generatedJson);

    const result = await ensureResourceBookIdentity(
      {
        id: 4,
        name: "Cached Book",
        bookIdentity: cachedCard,
        bookIdentityHash: "stale-hash",
      },
      makePages(10)
    );

    expect(mocks.generateContent).toHaveBeenCalledTimes(1);
    expect(result?.title).toBe("Generated Book");
    expect(mocks.set).toHaveBeenCalledWith(
      expect.objectContaining({ bookIdentityHash: hashSourcePages(makePages(10)) })
    );
  });

  it("deduplicates concurrent generations for the same resource", async () => {
    let resolveContent: (value: string) => void = () => {};
    const pending = new Promise<string>((resolve) => {
      resolveContent = resolve;
    });
    mocks.generateContent.mockReturnValue(pending);

    const resource = {
      id: 5,
      name: "Book",
      bookIdentity: null,
      bookIdentityHash: null,
    };
    const first = ensureResourceBookIdentity(resource, makePages(5));
    const second = ensureResourceBookIdentity(resource, makePages(5));
    resolveContent(generatedJson);

    const [a, b] = await Promise.all([first, second]);
    expect(mocks.generateContent).toHaveBeenCalledTimes(1);
    expect(a?.title).toBe("Generated Book");
    expect(b?.title).toBe("Generated Book");
  });

  it("returns null and does not cache when the provider fails", async () => {
    mocks.generateContent.mockRejectedValue(new Error("provider down"));

    const result = await ensureResourceBookIdentity(
      { id: 6, name: "Book", bookIdentity: null, bookIdentityHash: null },
      makePages(5)
    );

    expect(result).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });

  it("returns null and does not cache when the response is unusable", async () => {
    mocks.generateContent.mockResolvedValue("not a json card");

    const result = await ensureResourceBookIdentity(
      { id: 7, name: "Book", bookIdentity: null, bookIdentityHash: null },
      makePages(5)
    );

    expect(result).toBeNull();
    expect(mocks.update).not.toHaveBeenCalled();
  });
});
