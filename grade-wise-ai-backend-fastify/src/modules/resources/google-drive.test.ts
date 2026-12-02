import { describe, it, expect, vi, beforeEach } from "vitest";
import axios from "axios";

vi.mock("axios", () => ({
  default: {
    get: vi.fn(),
  },
}));

const { mockGetText, mockDestroy } = vi.hoisted(() => ({
  mockGetText: vi.fn(),
  mockDestroy: vi.fn(),
}));

vi.mock("pdf-parse", () => ({
  PDFParse: vi.fn().mockImplementation(function MockPDFParse() {
    return {
      getText: mockGetText,
      destroy: mockDestroy,
    };
  }),
}));

import {
  extractGoogleDriveFileId,
  isGoogleDriveUrl,
  isGoogleDriveHost,
  buildGoogleDriveDownloadUrl,
  parseFilenameFromContentDisposition,
  isPdfBuffer,
  fetchGoogleDrivePdf,
} from "./google-drive.js";
import { ValidationError } from "../../utils/errors.js";

describe("Google Drive PDF Helper", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockDestroy.mockResolvedValue(undefined);
  });

  describe("extractGoogleDriveFileId & isGoogleDriveUrl", () => {
    it("extracts ID from /file/d/<id>/view URLs", () => {
      const url = "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view?usp=sharing";
      expect(extractGoogleDriveFileId(url)).toBe("1AbCdEfGhIjKlMnOpQrStUvWxYz");
      expect(isGoogleDriveUrl(url)).toBe(true);
    });

    it("extracts ID from /file/d/<id>/preview and /edit URLs", () => {
      expect(
        extractGoogleDriveFileId("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/preview")
      ).toBe("1AbCdEfGhIjKlMnOpQrSt");
      expect(
        extractGoogleDriveFileId("https://docs.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/edit")
      ).toBe("1AbCdEfGhIjKlMnOpQrSt");
    });

    it("extracts ID from /open?id=<id> and /uc?id=<id> URLs", () => {
      expect(
        extractGoogleDriveFileId("https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrSt")
      ).toBe("1AbCdEfGhIjKlMnOpQrSt");
      expect(
        extractGoogleDriveFileId("https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrSt")
      ).toBe("1AbCdEfGhIjKlMnOpQrSt");
    });

    it("extracts ID from drive.usercontent.google.com/download?id=<id>", () => {
      expect(
        extractGoogleDriveFileId("https://drive.usercontent.google.com/download?id=1AbCdEfGhIjKlMnOpQrSt&export=download")
      ).toBe("1AbCdEfGhIjKlMnOpQrSt");
    });

    it("rejects non-Google-Drive hosts (SSRF protection)", () => {
      expect(extractGoogleDriveFileId("https://evil.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view")).toBeNull();
      expect(extractGoogleDriveFileId("http://127.0.0.1/file/d/1AbCdEfGhIjKlMnOpQrSt/view")).toBeNull();
      expect(extractGoogleDriveFileId("http://169.254.169.254/latest/meta-data/")).toBeNull();
      expect(extractGoogleDriveFileId("https://drive.google.com.evil.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view")).toBeNull();
      expect(isGoogleDriveHost("https://example.com/file.pdf")).toBe(false);
    });

    it("rejects malformed URLs, non-http protocols, and short IDs", () => {
      expect(extractGoogleDriveFileId("not-a-url")).toBeNull();
      expect(extractGoogleDriveFileId("file:///etc/passwd")).toBeNull();
      expect(extractGoogleDriveFileId("https://drive.google.com/file/d/short/view")).toBeNull();
      expect(extractGoogleDriveFileId("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrSt")).toBeNull();
    });
  });

  describe("buildGoogleDriveDownloadUrl", () => {
    it("builds a canonical uc export download URL", () => {
      expect(buildGoogleDriveDownloadUrl("1AbCdEfGhIjKlMnOpQrSt")).toBe(
        "https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrSt"
      );
    });
  });

  describe("parseFilenameFromContentDisposition", () => {
    it("parses RFC 5987 UTF-8 filenames", () => {
      expect(
        parseFilenameFromContentDisposition("attachment; filename*=UTF-8''Lecture%20Notes%201.pdf")
      ).toBe("Lecture Notes 1.pdf");
    });

    it("parses quoted and unquoted filenames", () => {
      expect(parseFilenameFromContentDisposition('attachment; filename="Syllabus.pdf"')).toBe(
        "Syllabus.pdf"
      );
      expect(parseFilenameFromContentDisposition("inline; filename=Chapter1.pdf; size=123")).toBe(
        "Chapter1.pdf"
      );
    });

    it("returns null when header is absent or empty", () => {
      expect(parseFilenameFromContentDisposition(undefined)).toBeNull();
      expect(parseFilenameFromContentDisposition("")).toBeNull();
    });
  });

  describe("isPdfBuffer", () => {
    it("detects %PDF- magic header or application/pdf content-type", () => {
      expect(isPdfBuffer(Buffer.from("%PDF-1.4 mock"))).toBe(true);
      expect(isPdfBuffer(Buffer.from("plain"), "application/pdf; charset=binary")).toBe(true);
      expect(isPdfBuffer(Buffer.from("<html>Login</html>"), "text/html")).toBe(false);
    });
  });

  describe("fetchGoogleDrivePdf", () => {
    const mockedGet = vi.mocked(axios.get);

    it("throws ValidationError for invalid Google Drive URL", async () => {
      await expect(
        fetchGoogleDrivePdf("https://example.com/test.pdf")
      ).rejects.toThrow(ValidationError);
      expect(mockedGet).not.toHaveBeenCalled();
    });

    it("throws ValidationError when Drive returns an HTML sign-in / private file page", async () => {
      mockedGet.mockResolvedValueOnce({
        data: Buffer.from("<html><body>Sign in to continue to Google Drive</body></html>"),
        headers: { "content-type": "text/html; charset=utf-8" },
      });

      await expect(
        fetchGoogleDrivePdf("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view")
      ).rejects.toThrow(/Anyone with the link/);
    });

    it("throws ValidationError when downloaded file is not a PDF", async () => {
      mockedGet.mockResolvedValueOnce({
        data: Buffer.from("PK\x03\x04not a pdf"),
        headers: { "content-type": "application/zip" },
      });

      await expect(
        fetchGoogleDrivePdf("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view")
      ).rejects.toThrow(/valid PDF/);
    });

    it("downloads valid PDF, extracts text, and resolves filename", async () => {
      mockedGet.mockResolvedValueOnce({
        data: Buffer.from("%PDF-1.7 valid content"),
        headers: {
          "content-type": "application/pdf",
          "content-disposition": 'attachment; filename="Algorithms.pdf"',
        },
      });
      mockGetText.mockResolvedValueOnce({ text: "  Chapter 1: Sorting Algorithms  " });

      const result = await fetchGoogleDrivePdf(
        "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view"
      );

      expect(result.filename).toBe("Algorithms.pdf");
      expect(result.text).toBe("Chapter 1: Sorting Algorithms");
      expect(result.buffer.toString("ascii").startsWith("%PDF-")).toBe(true);
      expect(mockDestroy).toHaveBeenCalledTimes(1);
    });

    it("follows large-file confirmation form when returned by Google Drive", async () => {
      mockedGet
        .mockResolvedValueOnce({
          data: Buffer.from(
            '<form action="https://drive.usercontent.google.com/download"><input type="hidden" name="confirm" value="t"><input type="hidden" name="uuid" value="abc-123"></form>'
          ),
          headers: { "content-type": "text/html" },
        })
        .mockResolvedValueOnce({
          data: Buffer.from("%PDF-1.7 large pdf"),
          headers: { "content-type": "application/pdf" },
        });
      mockGetText.mockResolvedValueOnce({ text: "Large PDF extracted text" });

      const result = await fetchGoogleDrivePdf(
        "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view"
      );

      expect(mockedGet).toHaveBeenCalledTimes(2);
      expect(result.text).toBe("Large PDF extracted text");
      expect(result.filename).toBe("Google Drive PDF (1AbCdEfG).pdf");
    });
  });
});
