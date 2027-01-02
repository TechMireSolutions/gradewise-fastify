/** Reads the pages of PDFs, scans and photos. */
import { AppError } from "../../../utils/errors.js";
import { isBrokenText } from "../../../utils/pdf/text-layer.js";
import { readPdfPages } from "../../../utils/public-pdf.js";
import { cleanPages } from "../content-cleaning.js";
import { type UnreadReason, openPhoto, readPagePictures } from "../page-pictures.js";
import type { ReadOptions, SourceContent, SourceKind } from "../source-content.js";

/** Pages in a PDF or slides, cleaned. */
export function toPagedContent(
  kind: SourceKind,
  name: string,
  pages: string[],
  unreadPages: number[] = [],
  unreadReason?: UnreadReason
): SourceContent {
  const { pages: clean, skippedPages } = cleanPages(pages);
  return { kind, type: "pages", name, pages, cleanPages: clean, skippedPages, unreadPages, ...(unreadReason && { unreadReason }) };
}

/** No page at all could be read. */
function unreadError(reason: UnreadReason | undefined, isScan: boolean): AppError {
  if (reason === "failed") return new AppError("PDF_READING_FAILED", "The pictures of the pages could not be read.", 503);
  return isScan
    ? new AppError("PDF_NO_TEXT", "The file has only pictures of text.", 422)
    : new AppError("PDF_BROKEN_TEXT", "The text of the PDF is damaged.", 422);
}

export async function readPdf(buffer: Buffer, kind: SourceKind, name: string, options: ReadOptions): Promise<SourceContent> {
  const textLayer = await readPdfPages(buffer);
  const isScan = !textLayer.some(Boolean);
  // A student may be waiting for the pages that have text, so pictures between them are read in the background only.
  const needsPicture = (text: string) => isBrokenText(text) || (!text && (isScan || Boolean(options.isBackground)));
  const wanted = textLayer.flatMap((text, i) => (needsPicture(text) ? [i + 1] : []));
  const { texts, unreadReason } =
    wanted.length > 0 ? await readPagePictures(buffer, wanted, options) : { texts: new Map<number, string>() };
  const unreadPages = wanted.filter((page) => !texts.has(page));
  // Questions written from damaged text would be guesses, so a page without a better one is left empty.
  const pages = textLayer.map((text, i) => (needsPicture(text) ? (texts.get(i + 1) ?? "") : text));
  if (options.askAi && !pages.some(Boolean)) {
    throw unreadPages.length > 0 ? unreadError(unreadReason, isScan) : new AppError("FILE_NO_TEXT", "The pages are empty.", 422);
  }
  return toPagedContent(kind, name, pages, unreadPages, unreadReason);
}

/** Larger pictures do not fit into one request to the AI. */
const MAX_PICTURE_BYTES = 10 * 1024 * 1024;

/** A photo of a page is a document with one page. */
export async function readPicture(buffer: Buffer, name: string, options: ReadOptions): Promise<SourceContent> {
  if (buffer.length > MAX_PICTURE_BYTES) throw new AppError("PICTURE_TOO_LARGE", "The picture is too large.", 422);
  const { texts, unreadReason } = await readPagePictures(buffer, [1], options, openPhoto);
  const text = texts.get(1);
  if (options.askAi && !text) {
    throw text === undefined ? unreadError(unreadReason, true) : new AppError("FILE_NO_TEXT", "The picture has no text.", 422);
  }
  return toPagedContent("picture", name, [text ?? ""], text === undefined ? [1] : [], unreadReason);
}
