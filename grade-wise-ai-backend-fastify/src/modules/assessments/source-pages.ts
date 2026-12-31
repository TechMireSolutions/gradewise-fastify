/**
 * Page-based source selection for AI question generation.
 *
 * Rule: every question comes from its own PDF page. For a paper with N
 * questions we pick N distinct pages from all available PDF pages and tell the
 * AI exactly which page each question must be written from. When the PDF has
 * fewer readable pages than questions, every page is used and the extra
 * questions are spread as evenly as possible, and a coverage warning is
 * returned so the instructor can be told.
 *
 * Three-layer Book Identity:
 *   Layer 1 — {@link BookIdentityCard}: whole-book title, thesis, key terms and
 *             chapter map. Generated for an external Drive PDF and cached in
 *             memory by content hash.
 *   Layer 2 — {@link SourcePage.sectionBreadcrumb} / `chapterIndex`:
 *             deterministic, zero-token heading trail extracted while pages are
 *             parsed (chapter/section headings are tracked in order).
 *   Layer 3 — the cleaned page/chunk body text.
 *
 * Prompts include the book card once at the top; each page adds only its
 * lightweight `[SECTION]` breadcrumb and body text, so the whole book is never
 * re-sent on every LLM call.
 */
import { type BookIdentityCard, toCardList, formatBookIdentityCard } from "./book-identity-card.js";

/** One readable page of a source PDF. */
export interface SourcePage {
  /** 1-based page number inside its document. */
  pageNumber: number;
  /** Name of the resource the page belongs to (shown when several PDFs are linked). */
  sourceName?: string;
  text: string;
  /** Layer 2 — deterministic heading trail, e.g. "Ch. 7 – Transactions > Weak Isolation Levels". */
  sectionBreadcrumb?: string;
  /** Layer 2 — 0-based index of the chapter this page belongs to. */
  chapterIndex?: number;
  /** Layer 1 — the book identity card for the document this page belongs to. */
  bookIdentity?: BookIdentityCard;
}

export interface PageCoverage {
  /** Readable PDF pages available across all linked PDFs. */
  pagesAvailable: number;
  /** Distinct pages actually sent to the AI. */
  pagesUsed: number;
  questionsRequested: number;
  /** True when every question gets its own page. */
  onePagePerQuestion: boolean;
  /** Human-readable note for the instructor when the rule cannot be met. */
  warning?: string;
}

/** Upper bound for all page text sent to the AI in one prompt. */
const MAX_TOTAL_PAGE_CHARS = 45_000;
const MAX_CHARS_PER_PAGE = 3_000;
const MIN_CHARS_PER_PAGE = 800;

/** How much of each page fits in one prompt that carries `pageCount` pages. */
export function charsPerPage(pageCount: number): number {
  return Math.max(
    MIN_CHARS_PER_PAGE,
    Math.min(MAX_CHARS_PER_PAGE, Math.floor(MAX_TOTAL_PAGE_CHARS / pageCount))
  );
}

// ─── Page selection ──────────────────────────────────────────────────────────

export function countTotalQuestions(
  blocks: Array<{ questionCount?: number | null }>
): number {
  const sum = blocks.reduce((acc, b) => acc + Math.max(0, b.questionCount ?? 0), 0);
  return sum > 0 ? sum : 10;
}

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

/**
 * Returns the page each question must be generated from (index = question
 * order). With enough pages this is one distinct, stratified page per question
 * (even coverage front to back); otherwise all pages are used and repeated as
 * evenly as possible.
 */
export function assignPagesToQuestions(
  pages: SourcePage[],
  totalQuestions: number,
  random: () => number = Math.random
): { assignments: SourcePage[]; coverage: PageCoverage } {
  const questionsRequested = Math.max(0, Math.floor(totalQuestions));
  const usable = pages.filter((p) => p.text.trim().length > 0);

  if (usable.length === 0 || questionsRequested === 0) {
    return {
      assignments: [],
      coverage: {
        pagesAvailable: usable.length,
        pagesUsed: 0,
        questionsRequested,
        onePagePerQuestion: usable.length > 0,
      },
    };
  }

  if (usable.length >= questionsRequested) {
    const assignments = pickStratifiedDistinct(usable, questionsRequested, random);
    return {
      assignments,
      coverage: {
        pagesAvailable: usable.length,
        pagesUsed: assignments.length,
        questionsRequested,
        onePagePerQuestion: true,
      },
    };
  }

  // Fewer pages than questions: question i uses page floor(i * P / Q), which
  // keeps the pages in order and gives each page either ⌊Q/P⌋ or ⌈Q/P⌉ questions.
  const assignments: SourcePage[] = [];
  for (let i = 0; i < questionsRequested; i++) {
    const idx = Math.floor((i * usable.length) / questionsRequested);
    assignments.push(usable[idx] as SourcePage);
  }

  return {
    assignments,
    coverage: {
      pagesAvailable: usable.length,
      pagesUsed: usable.length,
      questionsRequested,
      onePagePerQuestion: false,
      warning:
        `The linked PDF has only ${usable.length} readable page${usable.length === 1 ? "" : "s"}, ` +
        `but this assessment needs ${questionsRequested} questions, so some pages are used for more than one question. ` +
        `To keep one question per page, link a longer PDF or reduce the number of questions to ${usable.length} or fewer.`,
    },
  };
}

interface PageRange {
  pageFrom?: number | null;
  pageTo?: number | null;
}

export const hasPageRange = ({ pageFrom, pageTo }: PageRange): boolean => Boolean(pageFrom || pageTo);

export const isInPageRange = (page: SourcePage, { pageFrom, pageTo }: PageRange): boolean =>
  page.pageNumber >= (pageFrom || 1) && page.pageNumber <= (pageTo || Infinity);

function describePageRange({ pageFrom, pageTo }: PageRange): string {
  if (!pageTo) return `page ${pageFrom || 1} onwards`;
  return pageFrom === pageTo ? `page ${pageTo}` : `pages ${pageFrom || 1}-${pageTo}`;
}

/**
 * Like {@link assignPagesToQuestions}, but each block's questions come from its
 * own page range. A range without readable pages falls back to the whole PDF
 * with a warning, because a mistyped number must not stop a student's exam.
 */
export function assignPagesToBlocks(
  pages: SourcePage[],
  blocks: Array<PageRange & { questionCount: number }>,
  random: () => number = Math.random
): { assignments: SourcePage[]; coverage: PageCoverage } {
  const usable = pages.filter((page) => page.text.trim().length > 0);
  if (usable.length === 0 || !blocks.some(hasPageRange)) {
    return assignPagesToQuestions(pages, countTotalQuestions(blocks), random);
  }

  const warnings: string[] = [];
  const ranges = Map.groupBy(
    blocks.map((block, index) => ({ block, index })),
    ({ block }) => `${block.pageFrom || 1}-${block.pageTo || ""}`
  );
  const groups = [...ranges.values()].map((members) => {
    const range = members[0]?.block ?? {};
    const names = `${members.length > 1 ? "Blocks" : "Block"} ${members.map(({ index }) => index + 1).join(" and ")}`;
    const count = members.reduce((sum, { block }) => sum + block.questionCount, 0);
    const inRange = usable.filter((page) => isInPageRange(page, range));
    if (inRange.length === 0) {
      warnings.push(
        `${names}: the PDF has no readable text on ${describePageRange(range)}, so the whole PDF is used instead.`
      );
    }
    return { members, range, names, count, pool: inRange.length > 0 ? inRange : usable };
  });

  // The narrowest range chooses first: the others have more pages to turn to.
  const used = new Set<SourcePage>();
  const pagesByBlock: SourcePage[][] = [];
  for (const { members, range, names, count, pool } of groups.sort((a, b) => a.pool.length - b.pool.length)) {
    const unused = pool.filter((page) => !used.has(page));
    const isEnough = unused.length >= count;
    if (!isEnough) {
      const where = hasPageRange(range) ? ` on ${describePageRange(range)}` : "";
      warnings.push(
        `${names}: there are not enough separate pages${where} for ${count} questions, so some pages are used more than once.`
      );
    }
    const { assignments } = assignPagesToQuestions(isEnough ? unused : pool, count, random);
    for (const page of assignments) used.add(page);
    let start = 0;
    for (const { block, index } of members) {
      pagesByBlock[index] = assignments.slice(start, start + block.questionCount);
      start += block.questionCount;
    }
  }

  const assignments = pagesByBlock.flat();
  return {
    assignments,
    coverage: {
      pagesAvailable: usable.length,
      pagesUsed: used.size,
      questionsRequested: assignments.length,
      onePagePerQuestion: used.size === assignments.length,
      ...(warnings.length > 0 && { warning: warnings.join(" ") }),
    },
  };
}

export function formatPageLabel(page: SourcePage, showSource: boolean): string {
  return showSource && page.sourceName
    ? `Page ${page.pageNumber} of "${page.sourceName}"`
    : `Page ${page.pageNumber}`;
}

/**
 * Renders one page as `=== Page N ===` + optional `[SECTION]` breadcrumb +
 * cleaned body text. Only the lightweight breadcrumb and body are sent; the
 * whole book identity lives in the card once at the top of the prompt.
 */
function renderPageBlock(
  page: SourcePage,
  showSource: boolean,
  maxChars: number
): string {
  const text = page.text.trim();
  const body = text.length > maxChars ? text.slice(0, maxChars) : text;
  const lines = [`=== ${formatPageLabel(page, showSource)} ===`];
  const breadcrumb = page.sectionBreadcrumb?.trim();
  if (breadcrumb) lines.push(`[SECTION] ${breadcrumb}`);
  lines.push(body);
  return lines.join("\n");
}

function distinctPages(pages: SourcePage[]): SourcePage[] {
  const distinct: SourcePage[] = [];
  for (const page of pages) {
    if (!distinct.includes(page)) distinct.push(page);
  }
  return distinct;
}

/**
 * Batched reference material for several pages in one prompt: the Book
 * Identity Card(s) once at the top, then each distinct page with only its
 * `[SECTION]` breadcrumb and body text.
 *
 * @param bookIdentity card(s) to include once. When omitted, the cards attached
 *        to the pages are used; pass null to omit the card entirely.
 */
export function buildBatchedPagesContext(
  bookIdentity: BookIdentityCard | BookIdentityCard[] | null | undefined,
  pages: SourcePage[]
): string {
  if (pages.length === 0) return "";

  const cards =
    bookIdentity === undefined
      ? toCardList(
          pages
            .map((page) => page.bookIdentity)
            .filter((card): card is BookIdentityCard => Boolean(card))
        )
      : toCardList(bookIdentity);

  const distinct = distinctPages(pages);
  const sources = new Set(distinct.map((p) => p.sourceName ?? ""));
  const showSource = sources.size > 1;
  const perPageChars = charsPerPage(distinct.length);

  const parts: string[] = [];
  if (cards.length > 0) {
    parts.push(cards.map(formatBookIdentityCard).join("\n\n"));
  }
  parts.push(
    distinct
      .map((page) => renderPageBlock(page, showSource, perPageChars))
      .join("\n\n")
  );
  return parts.join("\n\n");
}
