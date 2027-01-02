import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";

vi.mock("axios", () => ({
  default: {
    get: vi.fn(),
  },
}));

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

import { fetchDrivePdf, fetchGoogleDocPdf, openPdfPictures, parseFilenameFromContentDisposition, readPdfPages } from "./public-pdf.js";

const ID = "1AbCdEfGhIjKlMnOpQrSt";
const mockedGet = vi.mocked(axios.get);
const answer = (data: string, contentType: string) =>
  mockedGet.mockResolvedValueOnce({ status: 200, data: Buffer.from(data), headers: { "content-type": contentType } });

// Hosts are resolved before every request.
vi.mock("node:dns/promises", () => ({ lookup: async () => [{ address: "8.8.8.8", family: 4 }] }));

beforeEach(() => {
  vi.clearAllMocks();
  mockDestroy.mockResolvedValue(undefined);
});

describe("parseFilenameFromContentDisposition", () => {
  it.each([
    ["attachment; filename*=UTF-8''Lecture%20Notes%201.pdf", "Lecture Notes 1.pdf"],
    ['attachment; filename="Syllabus.pdf"', "Syllabus.pdf"],
    ["inline; filename=Chapter1.pdf; size=123", "Chapter1.pdf"],
    ["", null],
    [undefined, null],
  ])("%s", (header, name) => {
    expect(parseFilenameFromContentDisposition(header)).toBe(name);
  });
});

describe("fetchDrivePdf", () => {
  it("returns the file", async () => {
    answer("%PDF-1.7 content", "application/pdf");
    expect((await fetchDrivePdf(ID)).buffer.toString()).toBe("%PDF-1.7 content");
    expect(mockedGet.mock.calls[0]?.[0]).toBe(`https://drive.google.com/uc?export=download&id=${ID}`);
  });

  it("follows the confirmation page of a large file", async () => {
    answer(
      '<form action="https://drive.usercontent.google.com/download"><input name="confirm" value="t"><input name="uuid" value="abc-123"></form>',
      "text/html"
    );
    answer("%PDF-1.7 large", "application/pdf");
    expect((await fetchDrivePdf(ID)).buffer.toString()).toBe("%PDF-1.7 large");
    expect(mockedGet.mock.calls[1]?.[0]).toContain("confirm=t&uuid=abc-123");
  });

  it.each([
    ["<html>Sign in to continue</html>", "text/html", "URL_PRIVATE"],
    ["<html>Google Drive - Quota exceeded</html>", "text/html", "DRIVE_BUSY"],
    ["PK zip", "application/zip", "NOT_A_PDF"],
    // A wrong content type does not make a file a PDF.
    ["PK zip", "application/pdf", "NOT_A_PDF"],
  ])("explains %s (%s)", async (data, contentType, code) => {
    answer(data, contentType);
    await expect(fetchDrivePdf(ID)).rejects.toMatchObject({ code });
  });
});

describe("fetchGoogleDocPdf", () => {
  it("asks Google for the document as a PDF", async () => {
    answer("%PDF-1.7 doc", "application/pdf");
    await fetchGoogleDocPdf(ID);
    expect(mockedGet.mock.calls[0]?.[0]).toBe(`https://docs.google.com/document/d/${ID}/export?format=pdf`);
  });

  it("says when the document is private", async () => {
    answer("<html>Sign in</html>", "text/html");
    await expect(fetchGoogleDocPdf(ID)).rejects.toMatchObject({ code: "URL_PRIVATE" });
  });
});

describe("readPdfPages", () => {
  it("keeps empty pages, so that page numbers stay right", async () => {
    mockGetText.mockResolvedValueOnce({ pages: [{ text: " One " }, { text: "" }, { text: "Three" }] });
    expect(await readPdfPages(Buffer.from("x"))).toEqual(["One", "", "Three"]);
    expect(mockDestroy).toHaveBeenCalledTimes(1);
  });

  it("tells a scan from a damaged file", async () => {
    mockGetText.mockResolvedValueOnce({ pages: [{ text: " " }] }).mockRejectedValueOnce(new Error("bad"));
    await expect(readPdfPages(Buffer.from("x"))).rejects.toMatchObject({ code: "PDF_NO_TEXT" });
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
