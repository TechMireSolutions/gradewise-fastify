/**
 * Page-based source selection for AI question generation.
 *
 * Rule: every question comes from its own PDF page. For a paper with N
 * questions we pick N distinct pages at random from all available PDF pages
 * and tell the AI exactly which page each question must be written from.
 * When the PDF has fewer readable pages than questions, every page is used
 * and the extra questions are spread as evenly as possible, and a coverage
 * warning is returned so the instructor can be told.
 */

/** One readable page of a source PDF. */
export interface SourcePage {
  /** 1-based page number inside its document. */
  pageNumber: number;
  /** Name of the resource the page belongs to (shown when several PDFs are linked). */
  sourceName?: string;
  text: string;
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
export const MAX_TOTAL_PAGE_CHARS = 45_000;
const MAX_CHARS_PER_PAGE = 3_000;
const MIN_CHARS_PER_PAGE = 800;

export function countTotalQuestions(
  blocks: Array<{ questionCount?: number | null }>
): number {
  const sum = blocks.reduce((acc, b) => acc + Math.max(0, b.questionCount ?? 0), 0);
  return sum > 0 ? sum : 10;
}

/**
 * Picks `count` distinct items at random (partial Fisher–Yates) and returns
 * them in their original order, so pages read naturally from front to back.
 */
export function pickRandomDistinct<T>(
  items: T[],
  count: number,
  random: () => number = Math.random
): T[] {
  const take = Math.max(0, Math.min(Math.floor(count), items.length));
  const indices = items.map((_, i) => i);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(random() * (indices.length - i));
    const tmp = indices[i] as number;
    indices[i] = indices[j] as number;
    indices[j] = tmp;
  }
  return indices
    .slice(0, take)
    .sort((a, b) => a - b)
    .map((i) => items[i] as T);
}

/**
 * Returns the page each question must be generated from (index = question
 * order). With enough pages this is one distinct random page per question;
 * otherwise all pages are used and repeated as evenly as possible.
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
    const assignments = pickRandomDistinct(usable, questionsRequested, random);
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

export function formatPageLabel(page: SourcePage, showSource: boolean): string {
  return showSource && page.sourceName
    ? `Page ${page.pageNumber} of "${page.sourceName}"`
    : `Page ${page.pageNumber}`;
}

/**
 * Builds the reference-material text for the AI: an explicit question→page
 * plan followed by the text of each selected page.
 *
 * @param firstQuestionNumber number shown for the first question (used when a
 *        single block is generated on its own).
 */
export function buildPagedContext(
  assignments: SourcePage[],
  firstQuestionNumber = 1
): string {
  if (assignments.length === 0) return "";

  const distinct: SourcePage[] = [];
  for (const page of assignments) {
    if (!distinct.includes(page)) distinct.push(page);
  }

  const sources = new Set(distinct.map((p) => p.sourceName ?? ""));
  const showSource = sources.size > 1;
  const perPageChars = Math.max(
    MIN_CHARS_PER_PAGE,
    Math.min(MAX_CHARS_PER_PAGE, Math.floor(MAX_TOTAL_PAGE_CHARS / distinct.length))
  );

  const onePerPage = distinct.length === assignments.length;
  const rule = onePerPage
    ? "STRICT PAGE RULE: Write exactly ONE question from each page below. Question N must be based only on the page assigned to it in the plan. Never write two questions from the same page."
    : "PAGE RULE: Follow the plan below. Each question must be based only on the page assigned to it. Pages are shared only because the source has fewer pages than questions; questions from the same page must test different facts.";

  const plan = assignments
    .map((page, i) => `- Question ${firstQuestionNumber + i} → ${formatPageLabel(page, showSource)}`)
    .join("\n");

  const pageTexts = distinct
    .map((page) => {
      const text = page.text.trim();
      const body = text.length > perPageChars ? text.slice(0, perPageChars) : text;
      return `=== ${formatPageLabel(page, showSource)} ===\n${body}`;
    })
    .join("\n\n");

  return `${rule}\nQuestion-to-page plan:\n${plan}\n\n${pageTexts}`;
}

/** A single page sent on its own may be longer than in a multi-page prompt. */
export const MAX_SINGLE_PAGE_CHARS = 6_000;

/**
 * Reference material for ONE question: the text of its assigned page and
 * nothing else from the document.
 *
 * @param share when a page is reused (PDF shorter than the paper), which use
 *        this is (`part`, 1-based) out of how many (`of`), so each call aims at
 *        a different part of the page.
 */
export function buildSinglePageContext(
  page: SourcePage,
  share: { part: number; of: number } = { part: 1, of: 1 }
): string {
  const text = page.text.trim();
  const body = text.length > MAX_SINGLE_PAGE_CHARS ? text.slice(0, MAX_SINGLE_PAGE_CHARS) : text;
  const label = formatPageLabel(page, Boolean(page.sourceName));
  const rule =
    share.of > 1
      ? `STRICT PAGE RULE: Write exactly ONE question based only on the page below. This page is shared by ${share.of} questions; this is question ${share.part} of ${share.of}, so base it on part ${share.part} of ${share.of} of the page.`
      : "STRICT PAGE RULE: Write exactly ONE question based only on the page below.";
  return `${rule}\n\n=== ${label} ===\n${body}`;
}
