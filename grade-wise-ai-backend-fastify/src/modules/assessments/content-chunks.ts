/** Splits source pages into parts, each enough for one question. */
import type { SourcePage } from "./source-pages.js";
import { chunkText } from "./text-excerpts.js";

/** Page text is most of what an exam costs, and a question needs only a few paragraphs. */
export const CHARS_PER_QUESTION = 1_200;
/** Shorter parts are often title pages or captions of pictures. */
const MIN_PART_CHARS = 200;

export const splitContent = (text: string): string[] => chunkText(text, CHARS_PER_QUESTION);

export const isFullPart = (text: string): boolean => text.length >= MIN_PART_CHARS;

/** The parts of one page. They never cross pages, so that a block's page range stays exact. */
export const splitPage = (page: SourcePage): SourcePage[] => splitContent(page.text).map((text) => ({ ...page, text }));

/** A web page has no pages, so its parts take their place. */
export const splitWebPage = (sourceName: string, text: string): SourcePage[] =>
  splitContent(text).map((part, i) => ({ pageNumber: i + 1, sourceName, text: part, isWebPage: true }));
