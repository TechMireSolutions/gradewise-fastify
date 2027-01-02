/** Reads the source links of an assessment. The link check and everything that reads them go through here. */
import { AppError } from "../../utils/errors.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { type FileKind, detectFile, isRecording } from "../../utils/file-kind.js";
import { type SourceLinkKind, classifySourceLink } from "../../utils/google-links.js";
import {
  type GoogleDocumentKind,
  fetchDriveFile,
  fetchGoogleDocument,
  fetchWebFile,
  parseFilenameFromContentDisposition,
} from "../../utils/public-files.js";
import type { FetchedFile } from "../../utils/safe-url.js";
import { type ContentAnalysis, analyseContent } from "./content-analysis.js";
import { TtlPromiseCache } from "./preview-cache.js";
import { readPdf, readPicture, toPagedContent } from "./readers/pdf.js";
import { type RecordingSource, describeVideo, findRecordingProblem } from "./readers/recording-source.js";
import { readSheets } from "./readers/sheet.js";
import { readSlides } from "./readers/slides.js";
import { MIN_TEXT_LENGTH, readWebPage } from "./readers/web-page.js";
import { readWord } from "./readers/word.js";
import type { ReadOptions, SourceContent, SourceKind } from "./source-content.js";
import { type FailedLink, toFailedLink } from "./source-failures.js";

/** A link whose kind is known. Recordings are read elsewhere, because that takes minutes. */
export type OpenedSource =
  | { type: "recording"; recording: RecordingSource }
  | { type: "file"; read: (options: ReadOptions) => Promise<SourceContent> };

const NEVER_READ: Partial<Record<SourceLinkKind, [code: string, message: string]>> = {
  invalid: ["INVALID_URL", "Please provide a valid URL."],
  drive_folder: ["DRIVE_FOLDER", "The link is a folder."],
  unsupported_google: ["UNSUPPORTED_GOOGLE", "This Google page is not a file."],
  unsupported_youtube: ["UNSUPPORTED_YOUTUBE", "This YouTube page is not a video."],
};

const DEFAULT_NAMES: Partial<Record<SourceLinkKind, string>> = {
  drive_file: "Google Drive file",
  google_doc: "Google Docs document",
  google_slides: "Google Slides presentation",
  google_sheet: "Google Sheets spreadsheet",
};

/** The last part of an address, or the website. */
function nameFromUrl(url: string): string {
  const { pathname, hostname } = new URL(url);
  const last = pathname.split("/").filter(Boolean).at(-1);
  try {
    return last ? decodeURIComponent(last) : hostname;
  } catch {
    return last ?? hostname;
  }
}

function toText(kind: SourceKind, name: string, text: string): SourceContent {
  if (text.length < MIN_TEXT_LENGTH) throw new AppError("FILE_NO_TEXT", "The file has no text.", 422);
  return { kind, type: "text", name, text };
}

function toSlides(name: string, buffer: Buffer): SourceContent {
  const slides = readSlides(buffer);
  if (!slides.some(Boolean)) throw new AppError("FILE_NO_TEXT", "The slides have no text.", 422);
  return toPagedContent("slides", name, slides);
}

async function readFile(file: FetchedFile, kind: FileKind, linkKind: SourceLinkKind, options: ReadOptions): Promise<SourceContent> {
  const { buffer } = file;
  const ownName = parseFilenameFromContentDisposition(file.contentDisposition);
  const name = ownName ?? DEFAULT_NAMES[linkKind] ?? nameFromUrl(file.url);
  switch (kind) {
    case "pdf":
      return readPdf(buffer, linkKind === "google_doc" ? "google_doc" : linkKind === "google_slides" ? "slides" : "pdf", name, options);
    case "word":
      return toText("word", name, readWord(buffer));
    case "slides":
      return toSlides(name, buffer);
    case "sheet":
      return toText("sheet", name, readSheets(buffer));
    case "picture":
      return readPicture(buffer, name, options);
    case "text":
      return readWebPage(file, ownName ?? new URL(file.url).hostname);
    case "old_office":
      throw new AppError("OLD_OFFICE", "Office files from before 2007 are not supported.", 422);
    default:
      throw new AppError("URL_NOT_SUPPORTED", "This kind of file is not supported.", 422);
  }
}

const isGoogleDocument = (kind: SourceLinkKind): kind is GoogleDocumentKind =>
  kind === "google_doc" || kind === "google_slides" || kind === "google_sheet";

/** Finds out what a link is. Throws an `AppError` whose code `toFailedLink` explains. */
export async function openSourceLink(rawUrl: string): Promise<OpenedSource> {
  const url = rawUrl.trim();
  const { kind: linkKind, fileId = "" } = classifySourceLink(url);
  const refusal = NEVER_READ[linkKind];
  if (refusal) throw new AppError(...refusal, 422);
  if (linkKind === "youtube") return { type: "recording", recording: await describeVideo(fileId) };

  const file = isGoogleDocument(linkKind)
    ? await fetchGoogleDocument(linkKind, fileId)
    : await (linkKind === "drive_file" ? fetchDriveFile(fileId) : fetchWebFile(url));
  const detected = detectFile(file.buffer, file.contentType);
  if (isRecording(detected)) {
    const name = parseFilenameFromContentDisposition(file.contentDisposition) ?? DEFAULT_NAMES[linkKind] ?? nameFromUrl(file.url);
    const mediaType = detected.mediaType ?? "audio/mpeg";
    const size = file.isPartial ? file.size : file.buffer.length;
    return { type: "recording", recording: { type: "file", name, url: file.url, mediaType, ...(size && { size }) } };
  }
  return { type: "file", read: (options) => readFile(file, detected.kind, linkKind, options) };
}

/** Reads one link now, unless it is a recording. */
export async function readSourceLink(url: string, options: ReadOptions): Promise<SourceContent> {
  const source = await openSourceLink(url);
  if (source.type === "recording") throw new AppError("RECORDING_NOT_READ", "Recordings are only read in the background.", 422);
  return source.read(options);
}

/** A whole class starts an exam at once: they share one download instead of making Google refuse them. */
const recentSources = new TtlPromiseCache<SourceContent>({ ttlMs: 10 * 60_000, maxEntries: 30 });

/** Another key may be able to read what this one could not. */
const isWorthKeeping = (content: SourceContent): boolean => content.type === "text" || content.unreadReason !== "no_reader";

/** For assessments whose sources were not stored yet. */
export const readSourceLinkForExam = (url: string, ephemeralProvider?: EphemeralProviderConfig): Promise<SourceContent> =>
  recentSources.getOrCreate(url.trim(), () => readSourceLink(url, { askAi: true, ephemeralProvider }), isWorthKeeping);

export type LinkCheck =
  | {
      ok: true;
      type: SourceContent["type"] | "recording";
      kind: SourceKind;
      name: string;
      pageCount?: number;
      readablePages?: number;
      skippedPages?: number;
      /** Pages that the AI reads from pictures after saving: scans, and pages with damaged letters. */
      picturePages?: number;
      /** Only of a recording, when it is known. */
      minutes?: number;
      /** What the content offers for questions. Missing while too little of it has been read to tell. */
      analysis?: ContentAnalysis;
    }
  | ({ ok: false } & Omit<FailedLink, "url">);

function describeContent(content: SourceContent): LinkCheck {
  const { kind, name } = content;
  if (content.type === "text") return { ok: true, type: "text", kind, name, analysis: analyseContent([content.text]) };
  const picturePages = content.unreadPages.length;
  return {
    ok: true,
    type: "pages",
    kind,
    name,
    pageCount: content.pages.length,
    readablePages: content.pages.filter(Boolean).length,
    skippedPages: content.skippedPages,
    ...(picturePages > 0 ? { picturePages } : { analysis: analyseContent(content.cleanPages) }),
  };
}

/**
 * Tells an instructor whether a link can be read and what it offers. Never returns the text itself,
 * and never asks an AI: it runs for every link that is typed.
 */
export async function checkSourceLink(url: string): Promise<LinkCheck> {
  try {
    const source = await openSourceLink(url);
    if (source.type === "recording") {
      const { name, minutes } = source.recording;
      const problem = findRecordingProblem(source.recording);
      if (problem) throw new AppError(problem, "The recording is too long or too large.", 422);
      return { ok: true, type: "recording", kind: "recording", name, ...(minutes && { minutes }) };
    }
    const content = await source.read({ askAi: false });
    // The next exam uses what the instructor just saw, not an older copy. It reads damaged pages itself.
    if (content.type === "pages" && content.unreadPages.length > 0) recentSources.delete(url.trim());
    else recentSources.set(url.trim(), content);
    return describeContent(content);
  } catch (error) {
    const { url: _url, ...failure } = toFailedLink(url, error);
    return { ok: false, ...failure };
  }
}
