import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../../utils/errors.js";

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), pages: vi.fn(), pictures: vi.fn() }));
vi.mock("./page-pictures.js", () => ({ readPagePictures: mocks.pictures, openPhoto: "photo" }));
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
      kind: "pdf",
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
    expect(check).toMatchObject({ ok: true, kind: "google_doc", name: "Notes.pdf", pageCount: 1 });
  });

  it("names a web page by its title, and never returns its text", async () => {
    mocks.fetch.mockResolvedValue(file(PAGE, "text/html"));
    expect(await checkSourceLink("https://site.example/")).toEqual({
      ok: true,
      type: "text",
      kind: "web_page",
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
    ["https://docs.google.com/forms/d/1AbCdEfGhIjKlMnOp/viewform", "unsupported"],
    ["https://www.youtube.com/@school", "unsupported"],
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
    // Whatever the website says, this is no text.
    mocks.fetch.mockResolvedValueOnce(file(Buffer.from([1, 0, 2, 0, 3]), "text/html"));
    expect(await checkSourceLink("https://site.example/")).toMatchObject({ ok: false, reason: "unsupported" });
    mocks.fetch.mockResolvedValueOnce(file(Buffer.from("\xd0\xcf\x11\xe0", "latin1"), "application/msword"));
    expect(await checkSourceLink("https://site.example/")).toMatchObject({ ok: false, message: expect.stringContaining(".docx") });
  });

  it("does not take the page that refuses programs for a lesson", async () => {
    mocks.fetch.mockResolvedValue(file(`<title>Client Challenge</title><p>${"A required part of this site couldn’t load. ".repeat(4)}</p>`, "text/html"));
    expect(await checkSourceLink("https://site.example/")).toMatchObject({ ok: false, reason: "private" });
  });

  it("recognises a recording without loading or hearing it", async () => {
    mocks.fetch.mockResolvedValue({ ...file("ID3", "application/octet-stream", 'attachment; filename="lesson.mp3"'), isPartial: true, size: 90_000_000 });
    expect(await checkSourceLink("https://site.example/a")).toEqual({ ok: true, type: "recording", kind: "recording", name: "lesson.mp3" });
    await expect(readSourceLink("https://site.example/a", { askAi: true })).rejects.toMatchObject({ code: "RECORDING_NOT_READ" });
  });

  it("knows the title and the length of a public video, and refuses a private one", async () => {
    mocks.fetch.mockResolvedValueOnce(file('{"title":"Cells"}', "application/json"));
    mocks.fetch.mockResolvedValueOnce(file('{"lengthSeconds":"1119"}', "text/html"));
    expect(await checkSourceLink("https://youtu.be/aircAruvnKk")).toEqual({ ok: true, type: "recording", kind: "recording", name: "Cells", minutes: 19 });
    mocks.fetch.mockRejectedValue(new AppError("URL_PRIVATE", "raw"));
    expect(await checkSourceLink("https://youtu.be/aircAruvnKk")).toMatchObject({ ok: false, message: expect.stringContaining("public YouTube videos") });
  });
});

describe("web page text", () => {
  it("reads pages that are not in UTF-8", async () => {
    const arabic = Buffer.from([0xe3, 0xd1, 0xcd, 0xc8, 0xc7, 0x20]);
    mocks.fetch.mockResolvedValue(file(Buffer.concat(Array(30).fill(arabic)), "text/html; charset=windows-1256"));
    expect(await readSourceLink("https://site.example/", { askAi: false })).toMatchObject({ text: expect.stringContaining("مرحبا") });
  });
});

describe("pages with damaged letters", () => {
  /** As Canva writes "امام محمد باقر": most letters are U+0000. */
  const DAMAGED = "ا\u0000\u0000م \u0000\u0000\u0000د \u0000ا\u0000ر \u0000\u0000\u0000";
  const READ = "امام محمد باقر (ع) یکم رجب کو پیدا ہوئے۔";
  const open = (...pages: string[]) => {
    mocks.fetch.mockResolvedValue(file("%PDF-1.7", "application/pdf"));
    mocks.pages.mockResolvedValue({ pages: pages.map((text) => ({ text })) });
  };

  it("are read from pictures for an exam, with the key that pays for it", async () => {
    open("Good page", DAMAGED, DAMAGED);
    mocks.pictures.mockResolvedValue({ texts: new Map([[2, READ]]), unreadReason: "failed" });
    const key = { provider: "gemini", apiKey: "k", model: "m" } as const;
    const content = await readSourceLinkForExam("https://site.example/mixed.pdf", key);
    expect(content).toMatchObject({ pages: ["Good page", READ, ""], unreadPages: [3], unreadReason: "failed" });
    expect(mocks.pictures).toHaveBeenCalledWith(expect.any(Buffer), [2, 3], { askAi: true, ephemeralProvider: key });
  });

  it("are only counted by the link check, which must stay free", async () => {
    open("Good page", DAMAGED);
    mocks.pictures.mockResolvedValue({ texts: new Map(), unreadReason: "not_asked" });
    const check = await checkSourceLink("https://site.example/free.pdf");
    expect(check).toMatchObject({ ok: true, pageCount: 2, readablePages: 1, picturePages: 1 });
    expect(check).not.toHaveProperty("analysis");
    expect(mocks.pictures).toHaveBeenLastCalledWith(expect.any(Buffer), [2], { askAi: false });
    // The exam after it must not get the unread copy.
    mocks.pictures.mockResolvedValue({ texts: new Map([[2, READ]]) });
    expect(await readSourceLinkForExam("https://site.example/free.pdf")).toMatchObject({ pages: ["Good page", READ], unreadPages: [] });
  });

  it.each([
    ["no_reader", "PDF_BROKEN_TEXT"],
    ["failed", "PDF_READING_FAILED"],
  ])("stop an exam when nothing could be read (%s)", async (unreadReason, code) => {
    open(DAMAGED, DAMAGED);
    mocks.pictures.mockResolvedValue({ texts: new Map(), unreadReason });
    await expect(readSourceLinkForExam("https://site.example/none.pdf")).rejects.toMatchObject({ code });
  });

  it("do not cost anything for a file with good text", async () => {
    open("Good page", "سورہ عصر میں اللہ نے زمانے کی قسم کھائی ہے۔");
    expect(await readSourceLinkForExam("https://site.example/good.pdf")).toMatchObject({ unreadPages: [] });
    expect(mocks.pictures).not.toHaveBeenCalled();
  });
});

describe("scans and photos", () => {
  it("are read from pictures, and a scan in between only when nobody is waiting", async () => {
    mocks.fetch.mockResolvedValue(file("%PDF-1.7", "application/pdf"));
    mocks.pages.mockResolvedValue({ pages: [{ text: "Typed page" }, { text: "" }] });
    mocks.pictures.mockResolvedValue({ texts: new Map([[2, "Scanned page"]]) });
    expect(await readSourceLink("https://site.example/a.pdf", { askAi: true })).toMatchObject({ pages: ["Typed page", ""], unreadPages: [] });
    expect(mocks.pictures).not.toHaveBeenCalled();
    expect(await readSourceLink("https://site.example/a.pdf", { askAi: true, isBackground: true })).toMatchObject({ pages: ["Typed page", "Scanned page"] });
  });

  it("cost nothing in a link check, which says that AI is needed", async () => {
    mocks.fetch.mockResolvedValue(file("%PDF-1.7", "application/pdf"));
    mocks.pages.mockResolvedValue({ pages: [{ text: "" }, { text: " " }] });
    mocks.pictures.mockResolvedValue({ texts: new Map(), unreadReason: "not_asked" });
    expect(await checkSourceLink("https://site.example/scan.pdf")).toMatchObject({ ok: true, pageCount: 2, readablePages: 0, picturePages: 2 });
  });

  it("explain which key is missing", async () => {
    mocks.fetch.mockResolvedValue(file(Buffer.from("\xff\xd8\xff", "latin1"), "image/jpeg"));
    mocks.pictures.mockResolvedValue({ texts: new Map(), unreadReason: "no_reader" });
    await expect(readSourceLink("https://site.example/page.jpg", { askAi: true })).rejects.toMatchObject({ code: "PDF_NO_TEXT" });
    mocks.pictures.mockResolvedValue({ texts: new Map([[1, "Photographed page"]]) });
    expect(await readSourceLink("https://site.example/page.jpg", { askAi: true })).toMatchObject({ kind: "picture", pages: ["Photographed page"] });
  });
});
