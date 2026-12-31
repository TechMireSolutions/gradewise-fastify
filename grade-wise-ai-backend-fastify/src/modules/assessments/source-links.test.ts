import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../../utils/errors.js";

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), pages: vi.fn() }));
vi.mock("../../utils/safe-url.js", () => ({ safeFetchFile: mocks.fetch }));
vi.mock("pdf-parse", () => ({
  PDFParse: class {
    getText = mocks.pages;
    destroy = async () => {};
  },
}));

import { checkSourceLink, readSourceLink, readSourceLinkForExam } from "./source-links.js";

const file = (body: string | Buffer, contentType: string, contentDisposition?: string) => ({
  url: "https://site.example/files/My%20Book.pdf",
  buffer: Buffer.from(body as string),
  contentType,
  contentDisposition,
});
const PAGE = `<title>Cells &amp; tissue</title><nav>Menu</nav><p>${"Cells are small. ".repeat(10)}</p>`;

beforeEach(() => vi.resetAllMocks());

describe("checkSourceLink", () => {
  it("counts the pages of a PDF on any website, and those with text", async () => {
    mocks.fetch.mockResolvedValue(file("%PDF-1.7", "application/octet-stream"));
    mocks.pages.mockResolvedValue({ pages: [{ text: "Secret text" }, { text: "" }, { text: "c" }] });
    const check = await checkSourceLink("https://site.example/book");
    expect(check).toEqual({
      ok: true,
      type: "pages",
      name: "My Book.pdf",
      pageCount: 3,
      readablePages: 2,
      skippedPages: 0,
      analysis: { parts: 1, words: 3, terms: 0, facts: 0, reasons: 0 },
    });
    expect(JSON.stringify(check)).not.toContain("Secret");
  });

  it("reads a Google Doc as a PDF", async () => {
    mocks.fetch.mockResolvedValue(file("%PDF-1.7", "application/pdf", 'attachment; filename="Notes.pdf"'));
    mocks.pages.mockResolvedValue({ pages: [{ text: "a" }] });
    const check = await checkSourceLink("https://docs.google.com/document/d/1AbCdEfGhIjKlMnOp/edit");
    expect(check).toMatchObject({ ok: true, name: "Notes.pdf", pageCount: 1 });
  });

  it("names a web page by its title, and never returns its text", async () => {
    mocks.fetch.mockResolvedValue(file(PAGE, "text/html"));
    expect(await checkSourceLink("https://site.example/")).toEqual({
      ok: true,
      type: "text",
      name: "Cells & tissue",
      analysis: { parts: 1, words: 33, terms: 0, facts: 0, reasons: 0 },
    });
  });

  it("gives the next exam what was just checked", async () => {
    mocks.fetch.mockResolvedValueOnce(file(PAGE, "text/html"));
    await readSourceLinkForExam("https://site.example/lesson");
    mocks.fetch.mockResolvedValueOnce(file(PAGE.replaceAll("small", "big"), "text/html"));
    await checkSourceLink(" https://site.example/lesson ");
    expect(await readSourceLinkForExam("https://site.example/lesson")).toMatchObject({ text: expect.stringContaining("big") });
    expect(mocks.fetch).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOp", "folder"],
    ["https://docs.google.com/spreadsheets/d/1AbCdEfGhIjKlMnOp/edit", "unsupported"],
    ["not a link", "invalid"],
  ])("refuses %s without downloading anything", async (url, reason) => {
    expect(await checkSourceLink(url)).toMatchObject({ ok: false, reason, isTemporary: false });
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it.each([
    ["URL_PRIVATE", "private", false],
    ["URL_TOO_LARGE", "too_large", false],
    ["URL_NOT_ALLOWED", "blocked", false],
    ["URL_FETCH_FAILED", "unreachable", true],
  ])("explains %s", async (code, reason, isTemporary) => {
    mocks.fetch.mockRejectedValue(new AppError(code, "raw"));
    expect(await checkSourceLink("https://site.example/")).toMatchObject({ ok: false, reason, isTemporary });
  });

  it("does not accept an empty page or another kind of file", async () => {
    mocks.fetch.mockResolvedValueOnce(file("<div id=root></div>", "text/html"));
    expect(await checkSourceLink("https://site.example/")).toMatchObject({ ok: false, reason: "no_text" });
    mocks.fetch.mockResolvedValueOnce(file("PNG", "image/png"));
    expect(await checkSourceLink("https://site.example/")).toMatchObject({ ok: false, reason: "unsupported" });
  });
});

describe("web page text", () => {
  it("reads pages that are not in UTF-8", async () => {
    const arabic = Buffer.from([0xe3, 0xd1, 0xcd, 0xc8, 0xc7, 0x20]);
    mocks.fetch.mockResolvedValue(file(Buffer.concat(Array(30).fill(arabic)), "text/html; charset=windows-1256"));
    expect(await readSourceLink("https://site.example/")).toMatchObject({ text: expect.stringContaining("مرحبا") });
  });
});
