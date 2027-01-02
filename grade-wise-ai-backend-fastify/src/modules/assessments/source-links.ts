/** Reads the source links of an assessment. The link check and exam generation both go through here. */
import { AppError } from "../../utils/errors.js";
import { classifySourceLink } from "../../utils/google-links.js";
import { hasPdfSignature } from "../../utils/pdf/validate.js";
import {
  fetchDrivePdf,
  fetchGoogleDocPdf,
  fetchWebFile,
  parseFilenameFromContentDisposition,
  readPdfPages,
} from "../../utils/public-pdf.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { isBrokenText } from "../../utils/pdf/text-layer.js";
import type { FetchedFile } from "../../utils/safe-url.js";
import { type ContentAnalysis, analyseContent } from "./content-analysis.js";
import { cleanPages } from "./content-cleaning.js";
import { htmlTitle, htmlToText } from "./html-text.js";
import { type UnreadReason, readPagePictures } from "./page-pictures.js";
import { TtlPromiseCache } from "./preview-cache.js";

export type SourceContent =
  | {
      type: "pages";
      name: string;
      /** The text of each page, repaired or read from a picture of it where the file has it damaged. */
      pages: string[];
      /** The same pages without what is not content. */
      cleanPages: string[];
      /** Pages left out, such as contents and references. */
      skippedPages: number;
      /** Numbers of the pages whose letters are damaged in the file and that were not read from a picture. */
      unreadPages: number[];
      unreadReason?: UnreadReason;
    }
  | { type: "text"; name: string; text: string };

export interface FailedLink {
  url: string;
  reason: string;
  /** What the instructor can do about it. */
  message: string;
  /** The same link may work in a few minutes. */
  isTemporary: boolean;
}

const SHARE_HINT = "Set sharing to “Anyone with the link”, then check again.";
const FAILURES: Record<string, { reason: string; message: string; isTemporary?: boolean }> = {
  INVALID_URL: { reason: "invalid", message: "This is not a complete web address." },
  DRIVE_FOLDER: { reason: "folder", message: "This is a folder. Link to one file inside it instead." },
  UNSUPPORTED_GOOGLE: {
    reason: "unsupported",
    message: "Only PDFs on Google Drive and Google Docs can be read. Save this file as a PDF and link to that.",
  },
  URL_PRIVATE: { reason: "private", message: `This link is private. ${SHARE_HINT}` },
  WEBSITE_REFUSED: {
    reason: "private",
    message: "This website needs a sign-in or does not let other programs read it. Link to another page, or to a PDF.",
  },
  URL_BUSY: {
    reason: "busy",
    message: "This website is limiting requests right now. Try again in a few minutes.",
    isTemporary: true,
  },
  URL_NOT_FOUND: { reason: "not_found", message: "Nothing was found at this link. It may have been deleted or moved." },
  URL_TOO_LARGE: { reason: "too_large", message: "This file is over 20 MB. Link to a smaller one, such as single chapters." },
  URL_NOT_ALLOWED: { reason: "blocked", message: "This address is not on the public internet." },
  DNS_RESOLUTION_FAILED: { reason: "not_found", message: "No website was found at this address. Check it for typing mistakes." },
  TOO_MANY_REDIRECTS: { reason: "unreadable", message: "This link keeps forwarding to other pages. Link to the final page." },
  NOT_A_PDF: { reason: "not_pdf", message: "This file is not a PDF. Save it as a PDF and link to that." },
  PDF_NO_TEXT: {
    reason: "no_text",
    message: "This PDF contains only pictures of pages (a scan), so its text cannot be read. Link to one with selectable text.",
  },
  PDF_BROKEN_TEXT: {
    reason: "broken_text",
    message:
      "The letters of this PDF are damaged, although it looks right: programs such as Canva save Urdu and Arabic like this. " +
      "The AI can read pictures of its pages instead, but that needs a Gemini, OpenAI, Claude or Mistral key. " +
      "Add one, or link to the same text in Google Docs or in a PDF saved from Word.",
  },
  PDF_READING_FAILED: {
    reason: "reading_failed",
    message:
      "The letters of this PDF are damaged, and the AI could not read the pictures of its pages just now. " +
      "Try again in a few minutes, or link to the same text in Google Docs.",
    isTemporary: true,
  },
  PDF_UNREADABLE: { reason: "unreadable", message: "This PDF is damaged or protected with a password." },
  PAGE_NO_TEXT: {
    reason: "no_text",
    message: "Almost no text was found on this page. It may need a sign-in, or build its text in the browser.",
  },
  URL_NOT_SUPPORTED: { reason: "unsupported", message: "Only PDFs and web pages can be read." },
  DRIVE_BUSY: {
    reason: "busy",
    message: "Google is limiting downloads of this file right now. Try again later.",
    isTemporary: true,
  },
};
const UNREACHABLE = {
  reason: "unreachable",
  message: "The website did not answer. Try again in a few minutes.",
  isTemporary: true,
};

export function toFailedLink(url: string, error: unknown): FailedLink {
  let code = error instanceof AppError ? error.code : "";
  if (code === "URL_PRIVATE" && classifySourceLink(url).kind === "web") code = "WEBSITE_REFUSED";
  const failure = FAILURES[code] ?? UNREACHABLE;
  return { url, isTemporary: false, ...failure };
}

/** A page with less text than this is a sign-in form, an error or an empty shell. */
const MIN_PAGE_TEXT_LENGTH = 100;
const MAX_HTML_LENGTH = 2_000_000;

function decodeText({ buffer, contentType }: FetchedFile): string {
  const charset =
    contentType.match(/charset=["']?([\w-]+)/i)?.[1] ??
    buffer.subarray(0, 2_048).toString("latin1").match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8").decode(buffer);
  } catch {
    return buffer.toString("utf8");
  }
}

const fileNameFromUrl = (url: string): string => {
  const { pathname, hostname } = new URL(url);
  const last = pathname.split("/").filter(Boolean).at(-1);
  try {
    return last ? decodeURIComponent(last) : hostname;
  } catch {
    return last ?? hostname;
  }
};

export interface ReadOptions {
  /** Whether pages with damaged letters may be read by AI, which costs money. Otherwise they are only counted. */
  askAi: boolean;
  /** The key that pays for it. The platform's without one. */
  ephemeralProvider?: EphemeralProviderConfig;
}

async function toPages(file: FetchedFile, fallbackName: string, options: ReadOptions): Promise<SourceContent> {
  const name = parseFilenameFromContentDisposition(file.contentDisposition) ?? fallbackName;
  const textLayer = await readPdfPages(file.buffer);
  const broken = textLayer.flatMap((text, i) => (isBrokenText(text) ? [i + 1] : []));
  const { texts, unreadReason } =
    broken.length > 0 ? await readPagePictures(file.buffer, broken, options) : { texts: new Map<number, string>() };
  const unreadPages = broken.filter((page) => !texts.has(page));
  // Questions written from damaged text would be guesses, so a page without a better one is left empty.
  const pages = textLayer.map((text, i) => (isBrokenText(text) ? (texts.get(i + 1) ?? "") : text));
  if (options.askAi && unreadPages.length > 0 && !pages.some(Boolean)) {
    throw unreadReason === "failed"
      ? new AppError("PDF_READING_FAILED", "The pictures of the pages could not be read.", 503)
      : new AppError("PDF_BROKEN_TEXT", "The text of the PDF is damaged.", 422);
  }
  const { pages: clean, skippedPages } = cleanPages(pages);
  return { type: "pages", name, pages, cleanPages: clean, skippedPages, unreadPages, ...(unreadReason && { unreadReason }) };
}

/** Reads one link now. Throws an `AppError` whose code `toFailedLink` explains. */
export async function readSourceLink(rawUrl: string, options: ReadOptions): Promise<SourceContent> {
  const url = rawUrl.trim();
  const { kind, fileId = "" } = classifySourceLink(url);
  switch (kind) {
    case "invalid":
      throw new AppError("INVALID_URL", "Please provide a valid URL.", 422);
    case "drive_folder":
      throw new AppError("DRIVE_FOLDER", "The link is a folder.", 422);
    case "unsupported_google":
      throw new AppError("UNSUPPORTED_GOOGLE", "This Google file type is not supported.", 422);
    case "drive_file":
      return toPages(await fetchDrivePdf(fileId), "Google Drive PDF", options);
    case "google_doc":
      return toPages(await fetchGoogleDocPdf(fileId), "Google Docs document", options);
  }

  const file = await fetchWebFile(url);
  if (hasPdfSignature(file.buffer)) return toPages(file, fileNameFromUrl(file.url), options);
  if (file.contentType && !/text\/|html|xml|json/i.test(file.contentType)) {
    throw new AppError("URL_NOT_SUPPORTED", "The URL must return a PDF or text.", 422);
  }
  const html = decodeText(file).slice(0, MAX_HTML_LENGTH);
  const text = htmlToText(html);
  if (text.length < MIN_PAGE_TEXT_LENGTH) throw new AppError("PAGE_NO_TEXT", "The page has no text.", 422);
  return { type: "text", name: htmlTitle(html) || new URL(file.url).hostname, text };
}

/** A whole class starts an exam at once: they share one download instead of making Google refuse them. */
const recentSources = new TtlPromiseCache<SourceContent>({ ttlMs: 10 * 60_000, maxEntries: 30 });

/** Another key may be able to read what this one could not. */
const isWorthKeeping = (content: SourceContent): boolean => content.type === "text" || content.unreadReason !== "no_reader";

export const readSourceLinkForExam = (url: string, ephemeralProvider?: EphemeralProviderConfig): Promise<SourceContent> =>
  recentSources.getOrCreate(url.trim(), () => readSourceLink(url, { askAi: true, ephemeralProvider }), isWorthKeeping);

export type LinkCheck =
  | {
      ok: true;
      type: SourceContent["type"];
      name: string;
      pageCount?: number;
      readablePages?: number;
      skippedPages?: number;
      /** Pages with damaged letters, which the AI will read from pictures when it writes the questions. */
      picturePages?: number;
      /** What the content offers for questions. Missing while too little of it has been read to tell. */
      analysis?: ContentAnalysis;
    }
  | ({ ok: false } & Omit<FailedLink, "url">);

/**
 * Tells an instructor whether a link can be read and what it offers. Never returns the text itself,
 * and never asks an AI: it runs for every link that is typed.
 */
export async function checkSourceLink(url: string): Promise<LinkCheck> {
  try {
    const content = await readSourceLink(url, { askAi: false });
    const picturePages = content.type === "pages" ? content.unreadPages.length : 0;
    // The next exam uses what the instructor just saw, not an older copy. It reads damaged pages itself.
    if (picturePages > 0) recentSources.delete(url.trim());
    else recentSources.set(url.trim(), content);
    if (content.type === "text") {
      return { ok: true, type: "text", name: content.name, analysis: analyseContent([content.text]) };
    }
    return {
      ok: true,
      type: "pages",
      name: content.name,
      pageCount: content.pages.length,
      readablePages: content.pages.filter(Boolean).length,
      skippedPages: content.skippedPages,
      ...(picturePages > 0 ? { picturePages } : { analysis: analyseContent(content.cleanPages) }),
    };
  } catch (error) {
    const { url: _url, ...failure } = toFailedLink(url, error);
    return { ok: false, ...failure };
  }
}
