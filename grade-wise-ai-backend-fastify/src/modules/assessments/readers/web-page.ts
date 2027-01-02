/** Reads web pages and text files. */
import { AppError } from "../../../utils/errors.js";
import { utf16Name } from "../../../utils/file-kind.js";
import type { FetchedFile } from "../../../utils/safe-url.js";
import { htmlTitle, htmlToText, isBlockPage, wholeHtmlText } from "../html-text.js";
import type { SourceContent } from "../source-content.js";

/** A page with less text than this is a sign-in form, an error or an empty shell. */
export const MIN_TEXT_LENGTH = 100;
const MAX_HTML_LENGTH = 2_000_000;

function decodeText({ buffer, contentType }: FetchedFile): string {
  const charset =
    utf16Name(buffer) ??
    contentType.match(/charset=["']?([\w-]+)/i)?.[1] ??
    buffer.subarray(0, 2_048).toString("latin1").match(/<meta[^>]+charset=["']?([\w-]+)/i)?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8").decode(buffer);
  } catch {
    return buffer.toString("utf8");
  }
}

export function readWebPage(file: FetchedFile, fileName: string): SourceContent {
  const html = decodeText(file).slice(0, MAX_HTML_LENGTH);
  const text = htmlToText(html);
  const title = htmlTitle(html);
  const wholeText = wholeHtmlText(html);
  if (isBlockPage(text) || isBlockPage(wholeText)) throw new AppError("WEBSITE_REFUSED", "The website refuses programs.", 422);
  if (text.length < MIN_TEXT_LENGTH) throw new AppError("PAGE_NO_TEXT", "The page has no text.", 422);
  return { kind: "web_page", type: "text", name: title || fileName, text, ...(wholeText && { wholeText }) };
}
