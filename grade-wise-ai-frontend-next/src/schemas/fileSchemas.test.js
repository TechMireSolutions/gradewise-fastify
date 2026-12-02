import test from "node:test";
import assert from "node:assert/strict";
import {
  FILE_CONSTANTS,
  PDF_GOOGLE_DRIVE_MESSAGE,
  isPdfFile,
  isValidGoogleDriveUrl,
  googleDriveLinkSchema,
  fileSchema,
  filesArraySchema,
  validateFiles,
} from "./fileSchemas.js";

test("FILE_CONSTANTS", async (t) => {
  await t.test("defines expected max file size of 10MB", () => {
    assert.strictEqual(FILE_CONSTANTS.MAX_FILE_SIZE, 10 * 1024 * 1024);
  });

  await t.test("includes Word, Plaintext, PowerPoint, and Image MIME types, excluding PDF", () => {
    assert.strictEqual(FILE_CONSTANTS.ALLOWED_FILE_TYPES.includes("application/pdf"), false);
    assert.strictEqual(FILE_CONSTANTS.ALLOWED_EXTENSIONS.includes(".pdf"), false);
    assert.ok(FILE_CONSTANTS.ALLOWED_FILE_TYPES.includes("text/plain"));
    assert.ok(FILE_CONSTANTS.ALLOWED_FILE_TYPES.includes("image/png"));
    assert.ok(FILE_CONSTANTS.ALLOWED_FILE_TYPES.includes("image/jpeg"));
    assert.ok(
      FILE_CONSTANTS.ALLOWED_FILE_TYPES.includes(
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      )
    );
  });
});

test("fileSchema", async (t) => {
  await t.test("accepts valid TXT document within size bounds", () => {
    const valid = {
      name: "syllabus.txt",
      size: 1024 * 500, // 500KB
      type: "text/plain",
    };
    const result = fileSchema.safeParse(valid);
    assert.strictEqual(result.success, true);
  });

  await t.test("rejects direct PDF upload with Google Drive instruction", () => {
    const pdfFile = {
      name: "syllabus.pdf",
      size: 1024 * 500,
      type: "application/pdf",
    };
    const result = fileSchema.safeParse(pdfFile);
    assert.strictEqual(result.success, false);
    assert.strictEqual(result.error.issues[0].message, PDF_GOOGLE_DRIVE_MESSAGE);
  });

  await t.test("rejects file with empty name", () => {
    const invalid = {
      name: "",
      size: 1024,
      type: "text/plain",
    };
    const result = fileSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /File name is required/);
  });

  await t.test("rejects file with 0 or negative size", () => {
    const invalid = {
      name: "empty.txt",
      size: 0,
      type: "text/plain",
    };
    const result = fileSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /positive/);
  });

  await t.test("rejects file exceeding 10MB", () => {
    const invalid = {
      name: "huge.docx",
      size: 11 * 1024 * 1024,
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
    const result = fileSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /must not exceed 10MB/);
  });

  await t.test("rejects unapproved MIME type", () => {
    const invalid = {
      name: "malware.exe",
      size: 1024,
      type: "application/x-msdownload",
    };
    const result = fileSchema.safeParse(invalid);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /Invalid file type/);
  });
});

test("filesArraySchema", async (t) => {
  await t.test("rejects empty array (min 1 file required)", () => {
    const result = filesArraySchema.safeParse([]);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /At least one file/);
  });

  await t.test("rejects more than 10 files", () => {
    const files = Array.from({ length: 11 }, (_, i) => ({
      name: `file_${i}.txt`,
      size: 1000,
      type: "text/plain",
    }));
    const result = filesArraySchema.safeParse(files);
    assert.strictEqual(result.success, false);
    assert.match(result.error.issues[0].message, /Cannot upload more than 10 files/);
  });
});

test("validateFiles helper", async (t) => {
  await t.test("returns success true for valid file list", () => {
    const mockFiles = [
      { name: "test.txt", size: 5000, type: "text/plain" },
    ];
    const outcome = validateFiles(mockFiles);
    assert.strictEqual(outcome.success, true);
    assert.strictEqual(outcome.data, mockFiles);
  });

  await t.test("rejects PDF file even when browser MIME type is empty", () => {
    const mockFiles = [
      { name: "notes.pdf", size: 5000, type: "" },
    ];
    assert.strictEqual(isPdfFile(mockFiles[0]), true);
    const outcome = validateFiles(mockFiles);
    assert.strictEqual(outcome.success, false);
    assert.strictEqual(outcome.error, PDF_GOOGLE_DRIVE_MESSAGE);
  });

  await t.test("returns success false with error message for invalid file list", () => {
    const mockFiles = [
      { name: "bad.bin", size: 5000, type: "application/octet-stream" },
    ];
    const outcome = validateFiles(mockFiles);
    assert.strictEqual(outcome.success, false);
    assert.match(outcome.error, /Invalid file type/);
  });
});

test("Google Drive URL validation", async (t) => {
  await t.test("accepts standard Google Drive file URLs", () => {
    assert.strictEqual(
      isValidGoogleDriveUrl("https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view?usp=sharing"),
      true
    );
    assert.strictEqual(
      isValidGoogleDriveUrl("https://drive.google.com/open?id=1AbCdEfGhIjKlMnOpQrSt"),
      true
    );
    assert.strictEqual(
      isValidGoogleDriveUrl("https://drive.google.com/uc?export=download&id=1AbCdEfGhIjKlMnOpQrSt"),
      true
    );
  });

  await t.test("rejects non-Google-Drive URLs and folder URLs", () => {
    assert.strictEqual(isValidGoogleDriveUrl("https://example.com/file.pdf"), false);
    assert.strictEqual(isValidGoogleDriveUrl("https://drive.google.com/drive/folders/1AbCdEfGhIjKlMnOpQrSt"), false);
    assert.strictEqual(isValidGoogleDriveUrl("not-a-url"), false);
  });

  await t.test("googleDriveLinkSchema validates url and optional name", () => {
    const ok = googleDriveLinkSchema.safeParse({
      url: "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view",
      name: "Biology Chapter 1",
    });
    assert.strictEqual(ok.success, true);

    const bad = googleDriveLinkSchema.safeParse({
      url: "https://dropbox.com/s/abc/file.pdf",
      name: "",
    });
    assert.strictEqual(bad.success, false);
    assert.match(bad.error.issues[0].message, /Google Drive/);
  });
});
