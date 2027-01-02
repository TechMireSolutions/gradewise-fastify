/** Downloads files that anyone can open: from Google Drive, Google's documents or any website. */
import { AppError } from "./errors.js";
import { detectFile, isRecording } from "./file-kind.js";
import { type FetchedFile, safeFetchFile } from "./safe-url.js";

const WEB_OPTIONS = {
  timeoutMs: 20_000,
  maxBytes: 20 * 1024 * 1024,
  // Audio and video are larger than the memory allows. They are downloaded to disk when they are read.
  stopAfterHead: (head: Buffer, contentType: string) => isRecording(detectFile(head, contentType)),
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

function extractConfirmationInput(html: string, name: string): string | null {
  const match =
    html.match(new RegExp(`name=["']${name}["'][^>]*value=["']([^"']+)["']`, "i")) ??
    html.match(new RegExp(`value=["']([^"']+)["'][^>]*name=["']${name}["']`, "i"));
  return match?.[1] ?? null;
}

/** Google answers with a web page instead of the file when it refuses or limits it. A shared web page comes as an attachment. */
const isAnswerPage = ({ contentType, contentDisposition }: FetchedFile): boolean =>
  /text\/html/i.test(contentType) && !/attachment/i.test(contentDisposition ?? "");

function assertIsFile(file: FetchedFile): FetchedFile {
  if (!isAnswerPage(file)) return file;
  if (/quota exceeded|too many users|unusual traffic/i.test(file.buffer.toString("utf8"))) {
    throw new AppError("DRIVE_BUSY", "Google is limiting downloads of this file right now.", 503);
  }
  throw new AppError("URL_PRIVATE", "The file is not shared with everyone.", 422);
}

/**
 * Downloads a publicly shared file from Google Drive. Drive answers large files
 * with an HTML "can't scan for viruses" page first; its confirmation values
 * fetch the real file.
 */
export async function fetchDriveFile(fileId: string): Promise<FetchedFile> {
  const file = await safeFetchFile(
    `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
    WEB_OPTIONS
  );
  if (!isAnswerPage(file)) return file;

  const html = file.buffer.toString("utf8");
  const confirm = extractConfirmationInput(html, "confirm");
  const uuid = extractConfirmationInput(html, "uuid");
  if (!html.includes("drive.usercontent.google.com/download") || !confirm || !uuid) return assertIsFile(file);

  const params = new URLSearchParams({ id: fileId, export: "download", confirm, uuid });
  return assertIsFile(await safeFetchFile(`https://drive.usercontent.google.com/download?${params}`, WEB_OPTIONS));
}

/** How Google hands out its own documents: as a PDF where pages count, and spreadsheets with all their sheets. */
const EXPORTS = {
  google_doc: (id: string) => `https://docs.google.com/document/d/${id}/export?format=pdf`,
  google_slides: (id: string) => `https://docs.google.com/presentation/d/${id}/export/pdf`,
  google_sheet: (id: string) => `https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`,
};
export type GoogleDocumentKind = keyof typeof EXPORTS;

export const fetchGoogleDocument = async (kind: GoogleDocumentKind, fileId: string): Promise<FetchedFile> =>
  assertIsFile(await safeFetchFile(EXPORTS[kind](encodeURIComponent(fileId)), WEB_OPTIONS));

/** Any other public address. It may hold a file of any kind or a web page. */
export const fetchWebFile = (url: string): Promise<FetchedFile> => safeFetchFile(url, WEB_OPTIONS);
