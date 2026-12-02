import { describe, it, expect, vi } from "vitest";

vi.mock("../../db/index.js", () => ({
  db: {},
  resources: {},
}));

import {
  extractTextFromFile,
  isPdfFile,
  uploadResourceService,
  PDF_UPLOAD_REJECTED_MESSAGE,
} from "./resources.service.js";
import { AppError } from "../../utils/errors.js";

describe("Resources Service Helpers", () => {
  describe("extractTextFromFile", () => {
    it("extracts text from plain text file buffer", async () => {
      const file = {
        filename: "syllabus.txt",
        mimetype: "text/plain",
        buffer: Buffer.from("Course syllabus for CS-101: Introduction to Algorithms."),
      };
      const text = await extractTextFromFile(file);
      expect(text).toBe("Course syllabus for CS-101: Introduction to Algorithms.");
    });

    it("strips null bytes from text content", async () => {
      const file = {
        filename: "document.txt",
        mimetype: "text/plain",
        buffer: Buffer.from("Hello\u0000 World\u0000!"),
      };
      const text = await extractTextFromFile(file);
      expect(text).toBe("Hello World!");
      expect(text.includes("\u0000")).toBe(false);
    });

    it("extracts text from markdown files based on extension", async () => {
      const file = {
        filename: "README.md",
        mimetype: "application/octet-stream",
        buffer: Buffer.from("# Topic Overview\nDetailed guide to data structures."),
      };
      const text = await extractTextFromFile(file);
      expect(text).toBe("# Topic Overview\nDetailed guide to data structures.");
    });

    it("extracts text from JSON files", async () => {
      const jsonContent = JSON.stringify({ subject: "Math", chapters: [1, 2, 3] });
      const file = {
        filename: "curriculum.json",
        mimetype: "application/json",
        buffer: Buffer.from(jsonContent),
      };
      const text = await extractTextFromFile(file);
      expect(text).toBe(jsonContent);
    });

    it("returns empty string for unsupported binary formats", async () => {
      const file = {
        filename: "archive.zip",
        mimetype: "application/zip",
        buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
      };
      const text = await extractTextFromFile(file);
      expect(text).toBe("");
    });

    it("returns empty string for empty buffer", async () => {
      const file = {
        filename: "empty.txt",
        mimetype: "text/plain",
        buffer: Buffer.from(""),
      };
      const text = await extractTextFromFile(file);
      expect(text).toBe("");
    });

    it("returns empty string for PDF files (direct PDF extraction disabled)", async () => {
      const file = {
        filename: "lecture.pdf",
        mimetype: "application/pdf",
        buffer: Buffer.from("%PDF-1.4 sample"),
      };
      const text = await extractTextFromFile(file);
      expect(text).toBe("");
    });
  });

  describe("isPdfFile", () => {
    it("detects PDF files by MIME type or extension", () => {
      expect(isPdfFile({ filename: "notes.pdf", mimetype: "application/octet-stream" })).toBe(true);
      expect(isPdfFile({ filename: "notes", mimetype: "application/pdf" })).toBe(true);
      expect(isPdfFile({ filename: "notes.PDF", mimetype: "" })).toBe(true);
      expect(isPdfFile({ filename: "notes.docx", mimetype: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).toBe(false);
    });
  });

  describe("uploadResourceService", () => {
    it("rejects direct PDF uploads with 400 AppError instructing Google Drive link", async () => {
      const pdfFile = {
        filename: "syllabus.pdf",
        mimetype: "application/pdf",
        buffer: Buffer.from("%PDF-1.4"),
      };

      let caught: unknown;
      try {
        await uploadResourceService([pdfFile], 1);
      } catch (err) {
        caught = err;
      }

      expect(caught).toBeInstanceOf(AppError);
      expect((caught as AppError).statusCode).toBe(400);
      expect((caught as AppError).message).toBe(PDF_UPLOAD_REJECTED_MESSAGE);
      expect((caught as AppError).message).toContain("Google Drive");
    });
  });
});
