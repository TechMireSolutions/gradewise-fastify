import axios from "axios";
import { PDFParse } from "pdf-parse";
import { ValidationError } from "./errors.js";
import { hasPdfSignature } from "./pdf/validate.js";
import { safeHttpAgent, safeHttpsAgent } from "./safe-url.js";

const ALLOWED_GOOGLE_DRIVE_HOSTS = new Set([
  "drive.google.com",
  "docs.google.com",
  "drive.usercontent.google.com",
]);

const FILE_ID_PATTERN = /^[a-zA-Z0-9_-]{10,128}$/;
const MAX_PDF_BYTES = 20 * 1024 * 1024;
const REQUEST_TIMEOUT_MS = 20_000;
const REQUEST_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; GradeWiseAI/1.0)",
};

/**
 * Extracts and validates a Google Drive file ID from common sharing/download URLs.
 */
export function extractGoogleDriveFileId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_GOOGLE_DRIVE_HOSTS.has(host)) {
      return null;
    }

    const pathname = parsed.pathname;

    // /file/d/<id>(/view|/preview|/edit)?
    const filePathMatch = pathname.match(
      /^\/file\/d\/([a-zA-Z0-9_-]+)(?:\/(?:view|preview|edit))?\/?$/
    );
    if (filePathMatch?.[1] && FILE_ID_PATTERN.test(filePathMatch[1])) {
      return filePathMatch[1];
    }

    // /open?id=<id> or /uc?id=<id>
    if (pathname === "/open" || pathname === "/uc") {
      const idParam = parsed.searchParams.get("id")?.trim() ?? "";
      if (FILE_ID_PATTERN.test(idParam)) {
        return idParam;
      }
    }

    // /download?id=<id> on drive.usercontent.google.com
    if (host === "drive.usercontent.google.com" && pathname === "/download") {
      const idParam = parsed.searchParams.get("id")?.trim() ?? "";
      if (FILE_ID_PATTERN.test(idParam)) {
        return idParam;
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Returns true if the URL is a valid supported Google Drive file URL.
 */
export function isGoogleDriveUrl(rawUrl: string): boolean {
  return extractGoogleDriveFileId(rawUrl) !== null;
}

/**
 * Builds the direct download endpoint for a Google Drive file ID.
 */
export function buildGoogleDriveDownloadUrl(fileId: string): string {
  return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
}

/**
 * Parses a filename from an HTTP Content-Disposition header.
 */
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

  const quotedMatch = header.match(/filename\s*=\s*"([^"]+)"/i);
  if (quotedMatch?.[1]) {
    const trimmed = quotedMatch[1].trim();
    if (trimmed) return trimmed;
  }

  const plainMatch = header.match(/filename\s*=\s*([^;\r\n]+)/i);
  if (plainMatch?.[1]) {
    const trimmed = plainMatch[1].trim().replace(/^"|"$/g, "");
    if (trimmed) return trimmed;
  }

  return null;
}

/**
 * Checks if a downloaded buffer and content type represent a PDF document.
 */
export function isPdfBuffer(buffer: Buffer, contentType?: string): boolean {
  return hasPdfSignature(buffer) || (contentType ?? "").toLowerCase().includes("application/pdf");
}

/**
 * Extracts readable text per page from a PDF buffer using pdf-parse.
 * Pages without text are kept as empty strings so that `pages[i]` is always
 * page number `i + 1` of the original document.
 */
async function extractPagesFromPdfBuffer(buffer: Buffer): Promise<string[]> {
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    const rawPages = Array.isArray((result as { pages?: Array<{ text?: string }> }).pages)
      ? (result as { pages: Array<{ text?: string }> }).pages.map((p) => (p.text ?? "").trim())
      : result.text.split("\f").map((p) => p.trim());

    return rawPages;
  } finally {
    await parser.destroy().catch(() => {});
  }
}

function extractConfirmationInput(html: string, name: string): string | null {
  const match =
    html.match(new RegExp(`name=["']${name}["'][^>]*value=["']([^"']+)["']`, "i")) ??
    html.match(new RegExp(`value=["']([^"']+)["'][^>]*name=["']${name}["']`, "i"));
  return match?.[1] ?? null;
}

function extractDriveConfirmParams(
  html: string
): { confirm: string; uuid: string } | null {
  if (!html.includes("drive.usercontent.google.com/download")) {
    return null;
  }
  const confirm = extractConfirmationInput(html, "confirm");
  const uuid = extractConfirmationInput(html, "uuid");
  if (!confirm || !uuid) {
    return null;
  }
  return { confirm, uuid };
}

interface DriveFile {
  buffer: Buffer;
  contentType: string;
  contentDisposition?: string;
}

async function downloadDriveFile(
  url: string,
  params?: Record<string, string>
): Promise<DriveFile> {
  try {
    const response = await axios.get<ArrayBuffer | Buffer>(url, {
      params,
      responseType: "arraybuffer",
      maxRedirects: 5,
      timeout: REQUEST_TIMEOUT_MS,
      maxContentLength: MAX_PDF_BYTES,
      maxBodyLength: MAX_PDF_BYTES,
      httpAgent: safeHttpAgent,
      httpsAgent: safeHttpsAgent,
      headers: REQUEST_HEADERS,
    });
    const { data, headers } = response;
    return {
      buffer: Buffer.isBuffer(data) ? data : Buffer.from(data),
      contentType: String(headers?.["content-type"] ?? ""),
      contentDisposition: headers?.["content-disposition"] as string | undefined,
    };
  } catch {
    throw new ValidationError(
      "Failed to download PDF from Google Drive. Please check the link and ensure sharing is set to 'Anyone with the link'."
    );
  }
}

/**
 * Downloads a publicly shared PDF from Google Drive and extracts its text.
 * Drive answers large files with an HTML "can't scan for viruses" page first;
 * its confirmation values fetch the real file.
 */
export async function fetchGoogleDrivePdf(
  rawUrl: string
): Promise<{ buffer: Buffer; filename: string; text: string; pages: string[] }> {
  const fileId = extractGoogleDriveFileId(rawUrl);
  if (!fileId) {
    throw new ValidationError(
      "Please provide a valid Google Drive PDF link (e.g. https://drive.google.com/file/d/.../view)."
    );
  }

  let file = await downloadDriveFile(buildGoogleDriveDownloadUrl(fileId));

  if (!hasPdfSignature(file.buffer) && file.contentType.toLowerCase().includes("text/html")) {
    const confirmParams = extractDriveConfirmParams(file.buffer.toString("utf8"));
    if (confirmParams) {
      const confirmed = await downloadDriveFile("https://drive.usercontent.google.com/download", {
        id: fileId,
        export: "download",
        ...confirmParams,
      });
      file = {
        ...confirmed,
        contentDisposition: confirmed.contentDisposition ?? file.contentDisposition,
      };
    }
  }

  const { buffer, contentType, contentDisposition } = file;
  if (!isPdfBuffer(buffer, contentType)) {
    throw new ValidationError(
      "Could not access a valid PDF from this Google Drive link. Please make sure the file is a PDF and sharing is set to 'Anyone with the link' (Viewer)."
    );
  }

  let pages: string[] = [];
  try {
    pages = await extractPagesFromPdfBuffer(buffer);
  } catch {
    throw new ValidationError(
      "Could not extract readable text from this Google Drive PDF. Please ensure the PDF contains selectable text."
    );
  }

  const text = pages.filter((p) => p.length > 0).join("\n\n").trim();
  if (!text) {
    throw new ValidationError(
      "Could not extract readable text from this Google Drive PDF. Please ensure the PDF contains selectable text."
    );
  }

  const filename =
    parseFilenameFromContentDisposition(contentDisposition) ??
    `Google Drive PDF (${fileId.slice(0, 8)}).pdf`;

  return { buffer, filename, text, pages };
}
