import { Readable } from "node:stream";
import { beforeEach, describe, expect, it, vi } from "vitest";
import axios from "axios";

vi.mock("axios", () => ({ default: { get: vi.fn() } }));
// Hosts are resolved before every request.
vi.mock("node:dns/promises", () => ({ lookup: async () => [{ address: "8.8.8.8", family: 4 }] }));

import { fetchDriveFile, fetchGoogleDocument, fetchWebFile, parseFilenameFromContentDisposition } from "./public-files.js";

const ID = "1AbCdEfGhIjKlMnOpQrSt";
const mockedGet = vi.mocked(axios.get);
const answer = (data: string | Buffer, contentType: string, disposition?: string) =>
  mockedGet.mockResolvedValueOnce({
    status: 200,
    data: Readable.from([Buffer.from(data as string)]),
    headers: { "content-type": contentType, ...(disposition && { "content-disposition": disposition }) },
  });

beforeEach(() => vi.clearAllMocks());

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

describe("fetchDriveFile", () => {
  it("returns the file", async () => {
    answer("%PDF-1.7 content", "application/pdf");
    expect((await fetchDriveFile(ID)).buffer.toString()).toBe("%PDF-1.7 content");
    expect(mockedGet.mock.calls[0]?.[0]).toBe(`https://drive.google.com/uc?export=download&id=${ID}`);
  });

  it("follows the confirmation page of a large file", async () => {
    answer(
      '<form action="https://drive.usercontent.google.com/download"><input name="confirm" value="t"><input name="uuid" value="abc-123"></form>',
      "text/html"
    );
    answer("%PDF-1.7 large", "application/pdf");
    expect((await fetchDriveFile(ID)).buffer.toString()).toBe("%PDF-1.7 large");
    expect(mockedGet.mock.calls[1]?.[0]).toContain("confirm=t&uuid=abc-123");
  });

  it.each([
    ["<html>Sign in to continue</html>", "text/html", "URL_PRIVATE"],
    ["<html>Google Drive - Quota exceeded</html>", "text/html", "DRIVE_BUSY"],
  ])("explains %s (%s)", async (data, contentType, code) => {
    answer(data, contentType);
    await expect(fetchDriveFile(ID)).rejects.toMatchObject({ code });
  });
});

describe("fetchGoogleDocument", () => {
  it.each([
    ["google_doc", `https://docs.google.com/document/d/${ID}/export?format=pdf`],
    ["google_slides", `https://docs.google.com/presentation/d/${ID}/export/pdf`],
    ["google_sheet", `https://docs.google.com/spreadsheets/d/${ID}/export?format=xlsx`],
  ] as const)("asks Google for a %s as a file", async (kind, url) => {
    answer("%PDF-1.7 doc", "application/pdf");
    await fetchGoogleDocument(kind, ID);
    expect(mockedGet.mock.calls[0]?.[0]).toBe(url);
  });

  it("says when the document is private", async () => {
    answer("<html>Sign in</html>", "text/html");
    await expect(fetchGoogleDocument("google_doc", ID)).rejects.toMatchObject({ code: "URL_PRIVATE" });
  });
});

it("accepts a web page that is shared as a file on Drive", async () => {
  answer("<html>Lesson</html>", "text/html", 'attachment; filename="lesson.html"');
  expect((await fetchDriveFile(ID)).buffer.toString()).toContain("Lesson");
});

it("does not load a recording into memory", async () => {
  answer(Buffer.concat([Buffer.from("ID3"), Buffer.alloc(30_000)]), "audio/mpeg");
  expect(await fetchWebFile("https://site.example/voice.mp3")).toMatchObject({ isPartial: true });
});
