import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  ask: vi.fn(),
  draw: vi.fn(),
  hasProvider: vi.fn(),
  redis: new Map<string, string>(),
}));
vi.mock("../../ai/generate.js", () => ({ generateContent: mocks.ask }));
vi.mock("../../ai/providers.js", () => ({ hasPictureProvider: mocks.hasProvider }));
vi.mock("../../utils/public-pdf.js", () => ({ openPdfPictures: () => ({ draw: mocks.draw, close: async () => {} }) }));
vi.mock("../../lib/redis.js", () => ({
  getRedis: () => ({ get: async (key: string) => mocks.redis.get(key) ?? null, set: async (key: string, value: string) => mocks.redis.set(key, value) }),
}));

import { MAX_PAGES_AT_ONCE, openPhoto, readPagePictures, readPictureReply } from "./page-pictures.js";

const PICTURE = (n: number) => new Uint8Array([n]);
const pagesTo = (count: number) => Array.from({ length: count }, (_, i) => i + 1);
let file = 0;
/** Every test has its own file, because texts are kept by content. */
const newFile = () => Buffer.from(`%PDF ${(file += 1)}`);

beforeEach(() => {
  vi.resetAllMocks();
  mocks.redis.clear();
  mocks.hasProvider.mockResolvedValue(true);
  mocks.draw.mockImplementation(async (pages: number[]) => pages.map(PICTURE));
  mocks.ask.mockImplementation(async (_prompt: string, { pictures }: { pictures: Uint8Array[] }) =>
    pictures.map((picture, i) => `=== PICTURE ${i + 1} ===\nصفحہ ${picture[0]}`).join("\n")
  );
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("readPictureReply", () => {
  it("finds the text of each picture, also of one without text", () => {
    const reply = "=== PICTURE 1 ===\nسورہ عصر\nزمانے کی قسم۔\n\n=== PICTURE 2 ===\n\n=== PICTURE 9 ===\nx";
    expect([...readPictureReply(reply, 3)]).toEqual([[0, "سورہ عصر\nزمانے کی قسم۔"], [1, ""]]);
  });

  it("leaves out what the model could not read, and answers in another form", () => {
    expect(readPictureReply("=== PICTURE 1 ===\n[?] کی [?] ہے [?]", 1).size).toBe(0);
    expect(readPictureReply("I cannot read this.", 1).size).toBe(0);
  });
});

describe("readPagePictures", () => {
  it("gives every page its own text, in few calls", async () => {
    const { texts, unreadReason } = await readPagePictures(newFile(), [2, 3, 5, 8, 9], { askAi: true });
    expect([...texts].sort(([a], [b]) => a - b)).toEqual([2, 3, 5, 8, 9].map((page) => [page, `صفحہ ${page}`]));
    expect(unreadReason).toBeUndefined();
    expect(mocks.ask).toHaveBeenCalledTimes(2);
    expect(mocks.ask.mock.calls[0]?.[1]).toMatchObject({ purpose: "pdf", pictures: [PICTURE(2), PICTURE(3), PICTURE(5), PICTURE(8)] });
  });

  it("never pays twice for a page, and stores what it read", async () => {
    const buffer = newFile();
    await readPagePictures(buffer, [1, 2], { askAi: true });
    await readPagePictures(buffer, [1, 2, 3], { askAi: true });
    expect(mocks.draw.mock.calls).toEqual([[[1, 2]], [[3]]]);
    expect(Object.keys(JSON.parse([...mocks.redis.values()][0] ?? "{}"))).toEqual(["1", "2", "3"]);
  });

  it("asks nothing for a link check", async () => {
    expect(await readPagePictures(newFile(), [1], { askAi: false })).toMatchObject({ unreadReason: "not_asked" });
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it("says when no key can look at pictures, and never uses the platform's for someone with a key of their own", async () => {
    mocks.hasProvider.mockResolvedValue(false);
    expect(await readPagePictures(newFile(), [1], { askAi: true })).toMatchObject({ unreadReason: "no_reader" });
    mocks.hasProvider.mockResolvedValue(true);
    const ephemeralProvider = { provider: "deepseek", apiKey: "k", model: "m" } as const;
    expect(await readPagePictures(newFile(), [1], { askAi: true, ephemeralProvider })).toMatchObject({ unreadReason: "no_reader" });
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it("keeps the pages that worked, and stops when nearly every call fails", async () => {
    mocks.ask.mockRejectedValueOnce(new Error("busy"));
    const { texts, unreadReason } = await readPagePictures(newFile(), pagesTo(8), { askAi: true });
    expect(texts.size).toBe(4);
    expect(unreadReason).toBe("failed");

    mocks.ask.mockReset().mockRejectedValue(new Error("down"));
    await readPagePictures(newFile(), pagesTo(80), { askAi: true });
    expect(mocks.ask.mock.calls.length).toBeLessThan(10);
  });

  it("reads a long book in parts, spread over all of it", async () => {
    const buffer = newFile();
    const first = await readPagePictures(buffer, pagesTo(100), { askAi: true });
    expect(first.unreadReason).toBe("too_many");
    expect(first.texts.size).toBe(MAX_PAGES_AT_ONCE);
    expect(Math.max(...first.texts.keys())).toBeGreaterThan(95);
    expect(await readPagePictures(buffer, pagesTo(100), { askAi: true })).toMatchObject({ texts: { size: 100 } });
  });

  it("reads a whole book at once when nobody is waiting, and stores it in between", async () => {
    const onProgress = vi.fn();
    const book = await readPagePictures(newFile(), pagesTo(170), { askAi: true, isBackground: true, onProgress });
    expect(book).toMatchObject({ texts: { size: 170 } });
    expect(book.unreadReason).toBeUndefined();
    expect(onProgress).toHaveBeenCalledTimes(3);
    expect(onProgress).toHaveBeenLastCalledWith(1);
  });

  it("sends a photo as it is", async () => {
    const photo = newFile();
    const { texts } = await readPagePictures(photo, [1], { askAi: true }, openPhoto);
    expect(texts.get(1)).toBe(`صفحہ ${photo[0]}`);
    expect(mocks.draw).not.toHaveBeenCalled();
  });
});
