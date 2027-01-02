/** Downloads and reads PDFs that anyone can open: from Google Drive, Google Docs or any website. */
import { PDFParse } from "pdf-parse";
import { AppError } from "./errors.js";
import { repairPages } from "./pdf/text-layer.js";
import { hasPdfSignature } from "./pdf/validate.js";
import { type FetchedFile, safeFetchFile } from "./safe-url.js";

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const WEB_FETCH_OPTIONS = { timeoutMs: 20_000, maxBytes: MAX_PDF_BYTES };
const PDF_FETCH_OPTIONS = {
  ...WEB_FETCH_OPTIONS,
  headers: { "User-Agent": "Mozilla/5.0 (compatible; GradeWiseAI/1.0)" },
};

/** Parses a filename from an HTTP Content-Disposition header. */
export function parseFilenameFromContentDisposition(header?: string): string | null {
  if (!header) return null;

  const utf8Match = header.match(/filename\*\s*=\s*UTF-8''([^;\r\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      const decoded = decodeURIComponent(utf8Match[1].trim().replace(/^"|"$/g, ""));
      if (decoded) return decoded;
    } catch {
      // Ignore malformed percent encoding and fall back to standard filename
    }
  }

  const plainMatch = header.match(/filename\s*=\s*(?:"([^"]+)"|([^;\r\n]+))/i);
  return (plainMatch?.[1] ?? plainMatch?.[2])?.trim().replace(/^"|"$/g, "") || null;
}

/**
 * The text of each page, in reading order. Pages without text are kept as empty strings so that
 * `pages[i]` is always page number `i + 1` of the original document. Some may still have missing
 * letters: ask `isBrokenText`.
 */
export async function readPdfPages(buffer: Buffer): Promise<string[]> {
  // The parser takes over the memory it is given, so it gets a copy.
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  let pages: string[];
  try {
    const result = await parser.getText();
    pages = Array.isArray(result.pages)
      ? result.pages.map((page) => (page.text ?? "").trim())
      : result.text.split("\f").map((page) => page.trim());
  } catch {
    throw new AppError("PDF_UNREADABLE", "The PDF is damaged or protected with a password.", 422);
  } finally {
    await parser.destroy().catch(() => {});
  }
  if (!pages.some(Boolean)) {
    throw new AppError("PDF_NO_TEXT", "The PDF has no text that can be selected.", 422);
  }
  return repairPages(pages);
}

/** Wide enough to read small print, and about what AI models look at before they shrink a picture. */
const PICTURE_WIDTH = 1_200;

/** Draws pages as PNG pictures. `draw` takes page numbers from 1. Call `close` when done. */
export function openPdfPictures(buffer: Buffer): { draw: (pageNumbers: number[]) => Promise<Uint8Array[]>; close: () => Promise<void> } {
  const parser = new PDFParse({ data: new Uint8Array(buffer) });
  const drawNow = async (pageNumbers: number[]): Promise<Uint8Array[]> => {
    const { pages } = await parser.getScreenshot({
      partial: pageNumbers,
      desiredWidth: PICTURE_WIDTH,
      imageBuffer: true,
      imageDataUrl: false,
    });
    return pages.map(({ data }) => data);
  };
  // The parser breaks when it is asked twice at once, so each request waits for the one before.
  let last: Promise<unknown> = Promise.resolve();
  return {
    draw: (pageNumbers) => {
      const drawing = last.then(() => drawNow(pageNumbers));
      last = drawing.catch(() => {});
      return drawing;
    },
    close: () => parser.destroy().catch(() => {}),
  };
}

function extractConfirmationInput(html: string, name: string): string | null {
  const match =
    html.match(new RegExp(`name=["']${name}["'][^>]*value=["']([^"']+)["']`, "i")) ??
    html.match(new RegExp(`value=["']([^"']+)["'][^>]*name=["']${name}["']`, "i"));
  return match?.[1] ?? null;
}

/** Drive and Docs answer with a web page instead of the file when they refuse or limit it. */
function toRefusal({ buffer, contentType }: FetchedFile): AppError {
  const html = contentType.toLowerCase().includes("text/html") ? buffer.toString("utf8") : "";
  if (/quota exceeded|too many users|unusual traffic/i.test(html)) {
    return new AppError("DRIVE_BUSY", "Google is limiting downloads of this file right now.", 503);
  }
  if (html) return new AppError("URL_PRIVATE", "The file is not shared with everyone.", 422);
  return new AppError("NOT_A_PDF", "The file is not a PDF.", 422);
}

/**
 * Downloads a publicly shared PDF from Google Drive. Drive answers large files
 * with an HTML "can't scan for viruses" page first; its confirmation values
 * fetch the real file.
 */
export async function fetchDrivePdf(fileId: string): Promise<FetchedFile> {
  const file = await safeFetchFile(
    `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
    PDF_FETCH_OPTIONS
  );
  if (hasPdfSignature(file.buffer)) return file;

  const html = file.contentType.toLowerCase().includes("text/html") ? file.buffer.toString("utf8") : "";
  const confirm = extractConfirmationInput(html, "confirm");
  const uuid = extractConfirmationInput(html, "uuid");
  if (!html.includes("drive.usercontent.google.com/download") || !confirm || !uuid) throw toRefusal(file);

  const params = new URLSearchParams({ id: fileId, export: "download", confirm, uuid });
  const confirmed = await safeFetchFile(
    `https://drive.usercontent.google.com/download?${params}`,
    PDF_FETCH_OPTIONS
  );
  if (!hasPdfSignature(confirmed.buffer)) throw toRefusal(confirmed);
  return confirmed;
}

/** Google turns a publicly shared document into a PDF, which keeps its page numbers. */
export async function fetchGoogleDocPdf(fileId: string): Promise<FetchedFile> {
  const file = await safeFetchFile(
    `https://docs.google.com/document/d/${encodeURIComponent(fileId)}/export?format=pdf`,
    PDF_FETCH_OPTIONS
  );
  if (!hasPdfSignature(file.buffer)) throw toRefusal(file);
  return file;
}

/** Any other public address. It may hold a PDF or a web page. */
export const fetchWebFile = (url: string): Promise<FetchedFile> => safeFetchFile(url, WEB_FETCH_OPTIONS);
