/** Removes what is not content from the pages of a PDF, with rules only. */
import { MIN_ENTRY_SHARE, entryShare, isBackMatterHeading } from "./back-matter.js";
import { findFrontMatter } from "./front-matter.js";
import { isChapterHeading, isTocPage } from "./page-headings.js";
import { tidyText } from "./text-excerpts.js";

export interface CleanedPages {
  /** The same pages in the same order. A page without content is an empty string. */
  pages: string[];
  /** Pages left out because they are the cover, contents, publisher's details, a reference list or an index. */
  skippedPages: number;
}

/**
 * Raise this when sources are read better than before. Exams that were prepared from the
 * old text are then written again.
 */
export const SOURCE_TEXT_VERSION = 2;

/** Headers and footers are among this many lines at the top and bottom of a page. */
const EDGE_LINES = 3;
/** A header is on this many pages out of those nearby. Chapters have their own headers, so the whole book does not count. */
const MIN_REPEATS = 3;
const PAGES_NEARBY = 6;
/** A wrong guess must never leave an exam without content. */
const MIN_KEPT = 0.3;

const ONLY_ADDRESS = /^(?:\S+@\S+\.\S+|https?:\/\/\S+|www\.\S+)$/i;
const HAS_DIGIT = /\p{Nd}/u;
const ONLY_NUMBER = /^\p{Nd}+$/u;

/** Lines that differ only in their number, such as page numbers, are the same header. */
const toKey = (line: string): string => line.toLowerCase().replace(/\p{Nd}+/gu, "#").replace(/\s+/g, " ").trim();

/** The lines at the top and at the bottom of a page that may be headers, footers or page numbers, from outside in. */
function edgesOf(lines: readonly string[]): number[][] {
  const count = Math.min(EDGE_LINES, lines.length);
  const top = Array.from({ length: count }, (_, i) => i);
  const bottom = top.map((i) => lines.length - 1 - i);
  return [top, bottom].map((edge) => {
    // "Question 5" may be content, so a line with a number must be the outermost one, or only a number.
    const end = edge.findIndex((i, distance) => distance > 0 && HAS_DIGIT.test(lines[i] ?? "") && !ONLY_NUMBER.test(lines[i] ?? ""));
    return end < 0 ? edge : edge.slice(0, end);
  });
}

function removeRunningLines(pages: string[][]): string[][] {
  const seenOn = new Map<string, number[]>();
  pages.forEach((lines, page) => {
    for (const key of new Set(edgesOf(lines).flat().map((i) => toKey(lines[i] ?? "")))) {
      const seen = seenOn.get(key);
      if (seen) seen.push(page);
      else seenOn.set(key, [page]);
    }
  });
  const isRunning = (line: string, page: number) =>
    (seenOn.get(toKey(line)) ?? []).filter((other) => Math.abs(other - page) <= PAGES_NEARBY).length >= MIN_REPEATS;
  return pages.map((lines, page) => {
    const running = new Set<number>();
    for (const edge of edgesOf(lines)) {
      // A repeated line below ordinary text is content.
      for (const i of edge) {
        if (!isRunning(lines[i] ?? "", page)) break;
        running.add(i);
      }
    }
    return lines.filter((_line, i) => !running.has(i));
  });
}

/** Leaves out reference lists and indexes, up to the next chapter or the next page of ordinary text. */
function removeBackMatter(pages: string[][]): string[][] {
  let isInside = false;
  return pages.map((lines) => {
    if (isInside && entryShare(lines) < MIN_ENTRY_SHARE) isInside = false;
    return lines.filter((line, i) => {
      if (isInside && isChapterHeading(line)) isInside = false;
      else if (!isInside && isBackMatterHeading(line)) isInside = entryShare(lines.slice(i + 1, i + 16)) >= MIN_ENTRY_SHARE;
      return !isInside;
    });
  });
}

const joinLines = (lines: string[]): string =>
  tidyText(lines.join("\n")).replace(/(\p{Ll})[-\u00AD]\n(?=\p{Ll})/gu, "$1");

const totalLength = (pages: readonly string[]): number => pages.reduce((sum, page) => sum + page.length, 0);

export function cleanPages(rawPages: readonly string[]): CleanedPages {
  const tidy = rawPages.map(tidyText);
  const frontMatter = findFrontMatter(tidy, isTocPage);
  const lines = tidy.map((page, i) => (frontMatter.has(i) ? [] : page.split("\n").filter((line) => !ONLY_ADDRESS.test(line))));
  const pages = removeBackMatter(removeRunningLines(lines)).map(joinLines);
  if (totalLength(pages) < totalLength(tidy) * MIN_KEPT) return { pages: tidy, skippedPages: 0 };
  return { pages, skippedPages: pages.filter((page, i) => !page && tidy[i]).length };
}
