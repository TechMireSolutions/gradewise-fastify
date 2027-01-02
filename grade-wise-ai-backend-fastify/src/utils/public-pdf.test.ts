import { describe, it, expect, vi, beforeEach } from "vitest";
const { mockGetText, mockDestroy, mockDraw } = vi.hoisted(() => ({
  mockDraw: vi.fn(),
  mockGetText: vi.fn(),
  mockDestroy: vi.fn(),
}));

vi.mock("pdf-parse", () => ({
  PDFParse: vi.fn().mockImplementation(function MockPDFParse() {
    return {
      getText: mockGetText,
      getScreenshot: mockDraw,
      destroy: mockDestroy,
    };
  }),
}));

import { openPdfPictures, readPdfPages } from "./public-pdf.js";

beforeEach(() => {
  vi.clearAllMocks();
  mockDestroy.mockResolvedValue(undefined);
});

describe("readPdfPages", () => {
  it("keeps empty pages, so that page numbers stay right", async () => {
    mockGetText.mockResolvedValueOnce({ pages: [{ text: " One " }, { text: "" }, { text: "Three" }] });
    expect(await readPdfPages(Buffer.from("x"))).toEqual(["One", "", "Three"]);
    expect(mockDestroy).toHaveBeenCalledTimes(1);
  });

  it("returns a scan without text, and refuses a damaged file", async () => {
    mockGetText.mockResolvedValueOnce({ pages: [{ text: " " }] }).mockRejectedValueOnce(new Error("bad"));
    expect(await readPdfPages(Buffer.from("x"))).toEqual([""]);
    await expect(readPdfPages(Buffer.from("x"))).rejects.toMatchObject({ code: "PDF_UNREADABLE" });
  });
});

it("draws pages for one request at a time, because the parser breaks otherwise", async () => {
  let running = 0;
  mockDraw.mockImplementation(async ({ partial }: { partial: number[] }) => {
    running += 1;
    expect(running).toBe(1);
    await new Promise((resolve) => setTimeout(resolve, 2));
    running -= 1;
    if (partial[0] === 2) throw new Error("bad page");
    return { pages: partial.map((page) => ({ data: new Uint8Array([page]) })) };
  });
  const pictures = openPdfPictures(Buffer.from("x"));
  const results = await Promise.allSettled([pictures.draw([1]), pictures.draw([2]), pictures.draw([3, 4])]);
  expect(results.map(({ status }) => status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
  expect(results[2]).toMatchObject({ value: [new Uint8Array([3]), new Uint8Array([4])] });
});
