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
 *             chapter map. Generated once per resource and cached on
 *             `resources.book_identity` (never regenerated per assessment).
 *   Layer 2 — {@link SourcePage.sectionBreadcrumb} / `chapterIndex`:
 *             deterministic, zero-token heading trail extracted while pages are
 *             parsed (chapter/section headings are tracked in order).
 *   Layer 3 — the cleaned page/chunk body text.
 *
 * Prompts include the book card once at the top; each page adds only its
 * lightweight `[SECTION]` breadcrumb and body text, so the whole book is never
 * re-sent on every LLM call.
 */

/** One chapter entry of the compact whole-book chapter map. */
export interface BookChapterMapEntry {
  chapter: string;
  summary: string;
}

/** Layer 1 — identity of an entire source document. */
export interface BookIdentityCard {
  title: string;
  /** 2-3 sentence summary of the book's central thesis. */
  coreThesis: string;
  /** 5-10 short key terms. */
  keyTerms: string[];
  /** Compact chapter summaries (capped to roughly 250 tokens). */
  chapterMap: BookChapterMapEntry[];
}

/** One readable page of a source PDF. */
export interface SourcePage {
  /** 1-based page number inside its document. */
  pageNumber: number;
  /** Name of the resource the page belongs to (shown when several PDFs are linked). */
  sourceName?: string;
  /** Resource row this page came from (used to cache the book identity). */
  resourceId?: number;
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
export const MAX_TOTAL_PAGE_CHARS = 45_000;
const MAX_CHARS_PER_PAGE = 3_000;
const MIN_CHARS_PER_PAGE = 800;

// ─── Book Identity limits ────────────────────────────────────────────────────

/** Only the ToC, first 2 pages and last 2 pages are ever sent to build the card. */
const MAX_BOOK_IDENTITY_SOURCE_PAGES = 4;
const MAX_BOOK_IDENTITY_TOC_PAGES = 2;
const MAX_BOOK_IDENTITY_SOURCE_PAGE_CHARS = 4_000;
const MAX_BOOK_IDENTITY_SOURCE_CHARS = 12_000;
const MAX_BOOK_CORE_THESIS_CHARS = 800;
const MAX_BOOK_KEY_TERMS = 10;
const MAX_BOOK_KEY_TERM_CHARS = 80;
const MAX_CHAPTER_MAP_ENTRIES = 15;
const MAX_CHAPTER_TITLE_CHARS = 120;
const MAX_CHAPTER_SUMMARY_CHARS = 240;
/** The chapter map is capped to roughly 250 tokens (~4 chars per token). */
export const MAX_CHAPTER_MAP_CHARS = 1_000;

// ─── Heading detection (Layer 2, pure code, zero LLM tokens) ─────────────────

const MAX_HEADING_LINE_CHARS = 120;

interface ParsedChapterHeading {
  label: string;
  /** 0-based chapter index derived from the marker, or null when not numeric. */
  chapterIndex: number | null;
}

interface ParsedSectionHeading {
  title: string;
  /** Chapter number implied by a numbered section (e.g. "7.2 ..." → 7). */
  chapterNumber: number | null;
}

interface HeadingState {
  chapterLabel?: string;
  chapterIndex?: number;
  sectionTitle?: string;
  lastChapterLabel?: string;
  nextChapterOrdinal: number;
}

function romanToNumber(input: string): number | null {
  const values: Record<string, number> = {
    i: 1,
    v: 5,
    x: 10,
    l: 50,
    c: 100,
    d: 500,
    m: 1000,
  };
  const lower = input.toLowerCase();
  if (!/^[ivxlcdm]+$/.test(lower)) return null;
  let total = 0;
  for (let i = 0; i < lower.length; i++) {
    const current = values[lower[i] ?? ""] ?? 0;
    const next = values[lower[i + 1] ?? ""] ?? 0;
    total += current < next ? -current : current;
  }
  return total > 0 ? total : null;
}

function cleanHeadingText(value: string): string {
  return value
    .replace(/\s+/g, " ")
    .replace(/^[\s:–—-]+/, "")
    .replace(/[\s:–—-]+$/, "")
    .trim();
}

function chapterPrefix(keyword: string): string {
  const normalized = keyword.toLowerCase().replace(/\./g, "");
  if (normalized === "chapter" || normalized === "ch") return "Ch.";
  return normalized.charAt(0).toUpperCase() + normalized.slice(1);
}

function parseChapterHeading(rawLine: string): ParsedChapterHeading | null {
  const line = cleanHeadingText(rawLine);
  if (!line || line.length > MAX_HEADING_LINE_CHARS) return null;

  const match = line.match(
    /^(chapter|ch\.?|part|unit|module|lesson|book)\s+([0-9]+|[ivxlcdm]+|[a-z])\b\s*(?:[:.\-–—]\s*)?(.*)$/i
  );
  if (!match) return null;

  const keyword = match[1] ?? "";
  const token = match[2] ?? "";
  const title = cleanHeadingText(match[3] ?? "").replace(/\.{2,}\s*\d+\s*$/, "").trim();
  const numeric = /^\d+$/.test(token) ? Number(token) : romanToNumber(token);

  return {
    label: `${chapterPrefix(keyword)} ${token}${title ? ` – ${title}` : ""}`,
    chapterIndex: numeric !== null && numeric > 0 ? numeric - 1 : null,
  };
}

function looksLikeTocLine(rawLine: string): boolean {
  const line = rawLine.trim();
  return (
    /(?:\.{2,}|…{2,})\s*\d+\s*$/.test(line) ||
    /^\d+(?:\.\d+)*\s+.+\s+\d{1,4}$/.test(line)
  );
}

function isTocPage(text: string): boolean {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 15);
  if (lines.some((line) => /^(table of contents|contents)$/i.test(line))) return true;
  return lines.filter(looksLikeTocLine).length >= 2;
}

function chapterNumberFromSection(sectionNumber: string): number | null {
  const first = sectionNumber.split(".")[0] ?? "";
  const parsed = Number(first);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

function parseSectionHeading(
  rawLine: string,
  markdownLevel = 0
): ParsedSectionHeading | null {
  const line = cleanHeadingText(rawLine);
  if (!line || line.length > MAX_HEADING_LINE_CHARS) return null;
  if (looksLikeTocLine(rawLine)) return null;

  const wordMatch = line.match(
    /^(?:section|sec\.?)\s+(\d+(?:\.\d+)*)\b\s*[:.\-–—]?\s*(.{2,100})$/i
  );
  if (wordMatch) {
    const number = wordMatch[1] ?? "";
    const title = cleanHeadingText(wordMatch[2] ?? "");
    return {
      title: title || `Section ${number}`,
      chapterNumber: chapterNumberFromSection(number),
    };
  }

  const numbered = line.match(/^(\d+(?:\.\d+)+)\.?\s+(.{2,100})$/);
  if (numbered) {
    const number = numbered[1] ?? "";
    return {
      title: cleanHeadingText(numbered[2] ?? ""),
      chapterNumber: chapterNumberFromSection(number),
    };
  }

  if (markdownLevel >= 2) {
    const numberedMarkdown = line.match(/^(\d+(?:\.\d+)*)\.?\s+(.{2,100})$/);
    if (numberedMarkdown) {
      const number = numberedMarkdown[1] ?? "";
      return {
        title: cleanHeadingText(numberedMarkdown[2] ?? ""),
        chapterNumber: chapterNumberFromSection(number),
      };
    }
    return { title: line, chapterNumber: null };
  }

  return null;
}

function markdownHeading(rawLine: string): { text: string; level: number } | null {
  const match = rawLine.trim().match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
  if (!match) return null;
  return {
    text: cleanHeadingText(match[2] ?? ""),
    level: (match[1] ?? "").length,
  };
}

function applyChapterHeading(
  state: HeadingState,
  heading: ParsedChapterHeading
): void {
  // Running headers repeat the same chapter on every page; keep the current
  // section instead of resetting it.
  if (heading.label === state.chapterLabel) return;

  state.chapterLabel = heading.label;
  state.sectionTitle = undefined;

  if (heading.chapterIndex !== null) {
    state.chapterIndex = heading.chapterIndex;
    state.nextChapterOrdinal = Math.max(
      state.nextChapterOrdinal,
      heading.chapterIndex + 1
    );
  } else if (state.lastChapterLabel !== heading.label) {
    state.chapterIndex = state.nextChapterOrdinal;
    state.nextChapterOrdinal += 1;
  }
  state.lastChapterLabel = heading.label;
}

function applySectionHeading(
  state: HeadingState,
  section: ParsedSectionHeading
): void {
  if (section.chapterNumber !== null) {
    const index = section.chapterNumber - 1;
    if (state.chapterIndex !== index) {
      state.chapterLabel = `Ch. ${section.chapterNumber}`;
      state.chapterIndex = index;
      state.lastChapterLabel = state.chapterLabel;
    }
  }
  state.sectionTitle = section.title;
}

function processHeadingLine(state: HeadingState, rawLine: string): void {
  const markdown = markdownHeading(rawLine);
  if (markdown) {
    const chapter = parseChapterHeading(markdown.text);
    if (chapter) {
      applyChapterHeading(state, chapter);
      return;
    }

    if (markdown.level === 1) {
      const numberedSection = parseSectionHeading(markdown.text, markdown.level);
      if (numberedSection) {
        applySectionHeading(state, numberedSection);
        return;
      }
      const numberedChapter = markdown.text.match(/^(\d{1,3})[.)]?\s+(.{2,100})$/);
      if (numberedChapter) {
        const number = Number(numberedChapter[1]);
        const title = cleanHeadingText(numberedChapter[2] ?? "");
        applyChapterHeading(state, {
          label: `Ch. ${number}${title ? ` – ${title}` : ""}`,
          chapterIndex: number > 0 ? number - 1 : null,
        });
        return;
      }
      if (markdown.text.length >= 2) {
        applyChapterHeading(state, { label: markdown.text, chapterIndex: null });
      }
      return;
    }

    const section = parseSectionHeading(markdown.text, markdown.level);
    if (section) {
      applySectionHeading(state, section);
    }
    return;
  }

  const chapter = parseChapterHeading(rawLine);
  if (chapter) {
    applyChapterHeading(state, chapter);
    return;
  }
  const section = parseSectionHeading(rawLine, 0);
  if (section) {
    applySectionHeading(state, section);
  }
}

function breadcrumbFromState(state: HeadingState): {
  sectionBreadcrumb?: string;
  chapterIndex?: number;
} {
  const parts: string[] = [];
  if (state.chapterLabel) parts.push(state.chapterLabel);
  if (state.sectionTitle) parts.push(state.sectionTitle);
  return {
    sectionBreadcrumb: parts.length > 0 ? parts.join(" > ") : undefined,
    chapterIndex: state.chapterIndex,
  };
}

/**
 * Layer 2: deterministically annotates every page with the heading trail and
 * chapter index of the document it belongs to. Pages are grouped per document
 * (resource id, falling back to source name), ordered by page number, and the
 * heading state is tracked as pages are parsed. No LLM tokens are used.
 *
 * Pages without headings inherit the current chapter/section from the pages
 * before them; existing `sectionBreadcrumb`/`chapterIndex` values are kept when
 * no heading information can be derived.
 */
export function annotateSourcePages(pages: SourcePage[]): SourcePage[] {
  const result = pages.map((page) => ({ ...page }));
  const groups = new Map<string, number[]>();

  pages.forEach((page, index) => {
    const key =
      page.resourceId !== undefined
        ? `r:${page.resourceId}`
        : `s:${page.sourceName ?? ""}`;
    const indices = groups.get(key);
    if (indices) indices.push(index);
    else groups.set(key, [index]);
  });

  for (const indices of groups.values()) {
    const ordered = [...indices].sort((a, b) => {
      const pageA = pages[a] as SourcePage;
      const pageB = pages[b] as SourcePage;
      return pageA.pageNumber - pageB.pageNumber || a - b;
    });
    const state: HeadingState = { nextChapterOrdinal: 0 };

    for (const index of ordered) {
      const page = pages[index] as SourcePage;
      if (!isTocPage(page.text)) {
        for (const line of page.text.split(/\r?\n/)) {
          processHeadingLine(state, line);
        }
      }
      const computed = breadcrumbFromState(state);
      const target = result[index] as SourcePage;
      if (computed.sectionBreadcrumb) {
        target.sectionBreadcrumb = computed.sectionBreadcrumb;
      }
      if (computed.chapterIndex !== undefined) {
        target.chapterIndex = computed.chapterIndex;
      }
    }
  }

  return result;
}

// ─── Book Identity Card helpers ──────────────────────────────────────────────

function cleanCardText(value: unknown, maxChars: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxChars);
}

function compactChapterMap(entries: unknown[]): BookChapterMapEntry[] {
  const result: BookChapterMapEntry[] = [];
  let used = 0;

  for (const entry of entries) {
    if (result.length >= MAX_CHAPTER_MAP_ENTRIES) break;
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    const chapter = cleanCardText(record["chapter"], MAX_CHAPTER_TITLE_CHARS);
    const summary = cleanCardText(record["summary"], MAX_CHAPTER_SUMMARY_CHARS);
    if (!chapter || !summary) continue;

    const separator = result.length > 0 ? 1 : 0;
    const remaining = MAX_CHAPTER_MAP_CHARS - used - separator;
    const fullLength = chapter.length + 2 + summary.length; // "chapter: summary"
    if (remaining <= 0) break;

    if (fullLength <= remaining) {
      result.push({ chapter, summary });
      used += separator + fullLength;
      continue;
    }

    const available = remaining - chapter.length - 2;
    if (available >= 8) {
      result.push({
        chapter,
        summary: summary.slice(0, available).trim(),
      });
      used += separator + chapter.length + 2 + Math.min(available, summary.length);
    }
    break;
  }

  return result;
}

/**
 * Validates and normalizes a Book Identity Card value (either parsed JSON or a
 * cached object from the database). Returns null when the value is unusable.
 */
export function normalizeBookIdentityCard(
  value: unknown,
  fallbackTitle = ""
): BookIdentityCard | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;

  const title =
    cleanCardText(record["title"], 200) || cleanCardText(fallbackTitle, 200);
  const coreThesis = cleanCardText(
    record["coreThesis"] ?? record["core_thesis"],
    MAX_BOOK_CORE_THESIS_CHARS
  );
  if (!title || !coreThesis) return null;

  const rawTerms = record["keyTerms"] ?? record["key_terms"];
  const keyTerms: string[] = [];
  const seenTerms = new Set<string>();
  if (Array.isArray(rawTerms)) {
    for (const term of rawTerms) {
      if (keyTerms.length >= MAX_BOOK_KEY_TERMS) break;
      const cleaned = cleanCardText(term, MAX_BOOK_KEY_TERM_CHARS);
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seenTerms.has(key)) continue;
      seenTerms.add(key);
      keyTerms.push(cleaned);
    }
  }

  const rawChapterMap = record["chapterMap"] ?? record["chapter_map"];
  const chapterMap = Array.isArray(rawChapterMap)
    ? compactChapterMap(rawChapterMap)
    : [];

  return { title, coreThesis, keyTerms, chapterMap };
}

/** Parses the LLM response for a Book Identity Card. */
export function parseBookIdentityCard(
  raw: string,
  fallbackTitle = ""
): BookIdentityCard | null {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const parsed: unknown = JSON.parse(cleaned.slice(start, end + 1));
    return normalizeBookIdentityCard(parsed, fallbackTitle);
  } catch {
    return null;
  }
}

/**
 * Chooses the only pages ever sent to build a Book Identity Card: the Table of
 * Contents page(s) when detected, the first two pages and the last two pages.
 * The middle of the book is never included.
 */
export function selectBookIdentitySource(pages: SourcePage[]): SourcePage[] {
  const readable = pages
    .filter((page) => page.text.trim().length > 0)
    .sort((a, b) => a.pageNumber - b.pageNumber);
  if (readable.length === 0) return [];

  const tocPages = readable
    .filter((page) => isTocPage(page.text))
    .slice(0, MAX_BOOK_IDENTITY_TOC_PAGES);
  const first = readable.slice(0, 2);
  const last = readable.slice(-2);

  const selected: SourcePage[] = [];
  const seen = new Set<string>();
  for (const page of [...tocPages, ...first, ...last]) {
    const key = `${page.resourceId ?? ""}|${page.sourceName ?? ""}|${page.pageNumber}`;
    if (seen.has(key)) continue;
    seen.add(key);
    selected.push(page);
    if (selected.length >= MAX_BOOK_IDENTITY_SOURCE_PAGES + MAX_BOOK_IDENTITY_TOC_PAGES) {
      break;
    }
  }

  const capped: SourcePage[] = [];
  let used = 0;
  for (const page of selected) {
    if (used >= MAX_BOOK_IDENTITY_SOURCE_CHARS) break;
    const limit = Math.min(
      MAX_BOOK_IDENTITY_SOURCE_PAGE_CHARS,
      MAX_BOOK_IDENTITY_SOURCE_CHARS - used
    );
    const text = page.text.trim();
    const slice = text.length > limit ? text.slice(0, limit) : text;
    capped.push({ ...page, text: slice });
    used += slice.length;
  }
  return capped;
}

/** Builds the one-time Book Identity Card prompt from ToC + first/last pages. */
export function buildBookIdentityPrompt(
  title: string,
  sourcePages: SourcePage[]
): string {
  const excerpts = sourcePages
    .map((page) => {
      const label = formatPageLabel(page, Boolean(page.sourceName));
      return `=== ${label} ===\n${page.text.trim()}`;
    })
    .join("\n\n");

  return `You are building a compact identity card for the book "${title}".
You are given ONLY its table of contents (if present), its first 2 pages and its last 2 pages. Do not invent details from pages that are not provided.

Return ONLY a JSON object (no markdown, no commentary) with exactly these fields:
{
  "title": "<book title>",
  "coreThesis": "<2-3 sentences capturing the book's central thesis>",
  "keyTerms": ["<5-10 short key terms>"],
  "chapterMap": [{ "chapter": "<chapter number/name>", "summary": "<one short sentence>" }]
}

Rules:
- coreThesis must be 2-3 sentences.
- keyTerms must contain 5 to 10 short terms.
- chapterMap must list the book's chapters compactly; keep the whole chapterMap to about 250 tokens or fewer (at most 15 short entries).
- Write in the language of the book.
- Return valid JSON only.

BOOK EXCERPTS:
${excerpts}`;
}

/** Renders a Book Identity Card as a compact prompt block (included once). */
export function formatBookIdentityCard(card: BookIdentityCard): string {
  const lines = [
    "[BOOK CARD]",
    `Title: ${card.title}`,
    `Core thesis: ${card.coreThesis}`,
  ];
  if (card.keyTerms.length > 0) {
    lines.push(`Key terms: ${card.keyTerms.join(", ")}`);
  }
  if (card.chapterMap.length > 0) {
    lines.push("Chapters:");
    for (const entry of card.chapterMap) {
      lines.push(`- ${entry.chapter}: ${entry.summary}`);
    }
  }
  lines.push("[/BOOK CARD]");
  return lines.join("\n");
}

function toCardList(
  input: BookIdentityCard | BookIdentityCard[] | null | undefined
): BookIdentityCard[] {
  const raw = Array.isArray(input) ? input : input ? [input] : [];
  const seen = new Set<string>();
  const cards: BookIdentityCard[] = [];
  for (const card of raw) {
    if (!card || typeof card !== "object") continue;
    const key = `${card.title}\u0000${card.coreThesis}`;
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push(card);
  }
  return cards;
}

// ─── Page selection ──────────────────────────────────────────────────────────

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

  const distinct = distinctPages(assignments);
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
    .map((page) => renderPageBlock(page, showSource, perPageChars))
    .join("\n\n");

  return `${rule}\nQuestion-to-page plan:\n${plan}\n\n${pageTexts}`;
}

/** A single page sent on its own may be longer than in a multi-page prompt. */
export const MAX_SINGLE_PAGE_CHARS = 6_000;

/**
 * Reference material for ONE question: the book card once at the top, then the
 * text of its assigned page (with its `[SECTION]` breadcrumb) and nothing else
 * from the document.
 *
 * @param share when a page is reused (PDF shorter than the paper), which use
 *        this is (`part`, 1-based) out of how many (`of`), so each call aims at
 *        a different part of the page.
 * @param bookIdentity defaults to the identity attached to the page.
 */
export function buildSinglePageContext(
  page: SourcePage,
  share: { part: number; of: number } = { part: 1, of: 1 },
  bookIdentity: BookIdentityCard | null = page.bookIdentity ?? null
): string {
  const label = formatPageLabel(page, Boolean(page.sourceName));
  const rule =
    share.of > 1
      ? `STRICT PAGE RULE: Write exactly ONE question based only on the page below. This page is shared by ${share.of} questions; this is question ${share.part} of ${share.of}, so base it on part ${share.part} of ${share.of} of the page.`
      : "STRICT PAGE RULE: Write exactly ONE question based only on the page below.";
  const parts = [rule];
  if (bookIdentity) parts.push(formatBookIdentityCard(bookIdentity));
  parts.push(renderPageBlock(page, Boolean(page.sourceName), MAX_SINGLE_PAGE_CHARS));
  return parts.join("\n\n");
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
  const perPageChars = Math.max(
    MIN_CHARS_PER_PAGE,
    Math.min(MAX_CHARS_PER_PAGE, Math.floor(MAX_TOTAL_PAGE_CHARS / distinct.length))
  );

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
