/**
 * Chooses the text each question is written from.
 *
 * Rule: every question comes from its own page while there are enough pages.
 * After that, other parts of the same pages are used, and only when no part is
 * left is one used again, with a warning for the instructor. Web pages join the
 * same pool: each of their parts counts as a page.
 *
 * What the AI learns about a book, in three layers:
 *   1. {@link BookIdentityCard}: title, thesis, key terms and chapter map.
 *   2. {@link SourcePage.sectionBreadcrumb}: the headings above the page, found by code.
 *   3. The part of the page itself.
 */
import type { BookIdentityCard } from "./book-identity-card.js";
import { isFullPart, splitPage } from "./content-chunks.js";

/** One readable page of a source, or the part of it that a question is written from. */
export interface SourcePage {
  /** 1-based page number inside its document. For a web page, the number of the part. */
  pageNumber: number;
  /** Name of the resource the page belongs to (shown when several PDFs are linked). */
  sourceName?: string;
  text: string;
  /** A part of a web page, which no page range includes. */
  isWebPage?: boolean;
  /** Layer 2 — deterministic heading trail, e.g. "Ch. 7 – Transactions > Weak Isolation Levels". */
  sectionBreadcrumb?: string;
  /** Layer 2 — 0-based index of the chapter this page belongs to. */
  chapterIndex?: number;
  /** Layer 1 — the book identity card for the document this page belongs to. */
  bookIdentity?: BookIdentityCard;
}

export interface PageCoverage {
  /** What the numbers count: PDF pages, or parts when there are web pages or fewer pages than questions. */
  unit: "pages" | "parts";
  available: number;
  /** Distinct ones actually sent to the AI. */
  used: number;
  questionsRequested: number;
  /** Note for the instructor when a part is used more than once. */
  warning?: string;
}

// ─── Page selection ──────────────────────────────────────────────────────────

/**
 * Stratified sampling: divides the list into `count` contiguous strata and
 * picks one random item from each. For 20 questions over a 200-page book this
 * gives one page from every 10-page slice, covering the book evenly from front
 * to back instead of clustering randomly. Returns picks in original order.
 */
export function pickStratifiedDistinct<T>(
  items: T[],
  count: number,
  random: () => number = Math.random
): T[] {
  const take = Math.max(0, Math.min(Math.floor(count), items.length));
  if (take === 0) return [];
  if (take === items.length) return items.slice();

  const picked: number[] = [];
  for (let stratum = 0; stratum < take; stratum++) {
    const start = Math.floor((stratum * items.length) / take);
    const end = Math.floor(((stratum + 1) * items.length) / take);
    const size = Math.max(1, end - start);
    const offset = Math.min(size - 1, Math.floor(random() * size));
    picked.push(start + offset);
  }
  return picked
    .sort((a, b) => a - b)
    .map((index) => items[index] as T);
}

export interface PageRange {
  pageFrom?: number | null;
  pageTo?: number | null;
}

export const hasPageRange = ({ pageFrom, pageTo }: PageRange): boolean => Boolean(pageFrom || pageTo);

export const isInPageRange = (page: SourcePage, { pageFrom, pageTo }: PageRange): boolean =>
  !page.isWebPage && page.pageNumber >= (pageFrom || 1) && page.pageNumber <= (pageTo || Infinity);

export function describePageRange({ pageFrom, pageTo }: PageRange): string {
  if (!pageTo) return `page ${pageFrom || 1} onwards`;
  return pageFrom === pageTo ? `page ${pageTo}` : `pages ${pageFrom || 1}-${pageTo}`;
}

interface PageWithParts {
  page: SourcePage;
  parts: SourcePage[];
}

/** Leaves out nearly empty parts, unless every one is needed. */
function preferFull<T>(items: T[], count: number, textOf: (item: T) => string): T[] {
  const full = items.filter((item) => isFullPart(textOf(item)));
  return full.length >= count ? full : items;
}

const pickRandom = <T>(items: T[], random: () => number): T => items[Math.floor(random() * items.length)] as T;

/** Parts for `count` questions, in the order of the source. `isRepeated` when there are too few of them. */
function pickParts(
  pool: PageWithParts[],
  count: number,
  used: ReadonlySet<SourcePage>,
  random: () => number
): { picked: SourcePage[]; isRepeated: boolean } {
  const pickPages = (pages: PageWithParts[]) =>
    pickStratifiedDistinct(preferFull(pages, count, ({ page }) => page.text), count, random).map(({ parts }) =>
      pickRandom(preferFull(parts, 1, (part) => part.text), random)
    );

  const untouched = pool.filter(({ parts }) => !parts.some((part) => used.has(part)));
  if (untouched.length >= count) return { picked: pickPages(untouched), isRepeated: false };

  const unused = pool
    .map(({ page, parts }) => ({ page, parts: parts.filter((part) => !used.has(part)) }))
    .filter(({ parts }) => parts.length > 0);
  const unusedParts = unused.flatMap(({ parts }) => parts);
  const allParts = pool.flatMap(({ parts }) => parts);
  if (unusedParts.length < count) {
    // Part i * P / Q keeps the order and uses each part about equally often.
    const picked = Array.from({ length: count }, (_, i) => allParts[Math.floor((i * allParts.length) / count)] as SourcePage);
    return { picked, isRepeated: true };
  }

  const picked = new Set(pickPages(unused));
  const others = unusedParts.filter((part) => !picked.has(part));
  const missing = count - picked.size;
  for (const part of pickStratifiedDistinct(preferFull(others, missing, ({ text }) => text), missing, random)) picked.add(part);
  return { picked: allParts.filter((part) => picked.has(part)), isRepeated: false };
}

/**
 * Returns the part each question is written from (index = question order).
 * Each block's questions come from its own page range. A range without readable
 * pages falls back to all content with a warning, because a mistyped number must
 * not stop a student's exam.
 */
export function assignPagesToBlocks(
  pages: SourcePage[],
  blocks: Array<PageRange & { questionCount: number }>,
  random: () => number = Math.random
): { assignments: SourcePage[]; coverage: PageCoverage } {
  const all = pages.filter((page) => page.text.trim()).map((page) => ({ page, parts: page.isWebPage ? [page] : splitPage(page) }));
  const partCount = all.reduce((sum, { parts }) => sum + parts.length, 0);
  const warnings: string[] = [];
  const ranges = Map.groupBy(
    blocks.map((block, index) => ({ block, index })),
    ({ block }) => `${block.pageFrom || 1}-${block.pageTo || ""}`
  );
  const groups = [...ranges.values()].map((members) => {
    const range = members[0]?.block ?? {};
    const names = `${members.length > 1 ? "Blocks" : "Block"} ${members.map(({ index }) => index + 1).join(" and ")}`;
    const count = members.reduce((sum, { block }) => sum + block.questionCount, 0);
    const inRange = hasPageRange(range) ? all.filter(({ page }) => isInPageRange(page, range)) : all;
    if (inRange.length === 0 && all.length > 0) {
      warnings.push(
        `${names}: there is no readable PDF text on ${describePageRange(range)}, so all of the content is used instead.`
      );
    }
    return { members, range, names, count, pool: inRange.length > 0 ? inRange : all };
  });

  // The narrowest range chooses first: the others have more pages to turn to.
  const used = new Set<SourcePage>();
  const partsByBlock: SourcePage[][] = [];
  for (const { members, range, names, count, pool } of all.length > 0 ? groups.sort((a, b) => a.pool.length - b.pool.length) : []) {
    const { picked, isRepeated } = pickParts(pool, count, used, random);
    if (isRepeated) {
      const available = pool.reduce((sum, { parts }) => sum + parts.length, 0);
      warnings.push(
        hasPageRange(range)
          ? `${names}: there is not enough separate text on ${describePageRange(range)} for ${count} questions, so some of it is used more than once.`
          : `The linked content has only enough text for about ${available} separate question${available === 1 ? "" : "s"}, ` +
              `but ${count} are needed, so some of it is used more than once. Add more content or ask fewer questions.`
      );
    }
    for (const part of picked) used.add(part);
    let start = 0;
    for (const { block, index } of members) {
      partsByBlock[index] = picked.slice(start, start + block.questionCount);
      start += block.questionCount;
    }
  }

  const assignments = partsByBlock.flat();
  const isByPage = assignments.length <= all.length && !pages.some((page) => page.isWebPage);
  return {
    assignments,
    coverage: {
      unit: isByPage ? "pages" : "parts",
      available: isByPage ? all.length : partCount,
      used: used.size,
      questionsRequested: assignments.length,
      ...(warnings.length > 0 && { warning: warnings.join(" ") }),
    },
  };
}

export function formatPageLabel({ isWebPage, pageNumber, sourceName }: SourcePage, showSource: boolean): string {
  const label = isWebPage ? `Web page, part ${pageNumber}` : `Page ${pageNumber}`;
  return showSource && sourceName ? `${label} of "${sourceName}"` : label;
}
