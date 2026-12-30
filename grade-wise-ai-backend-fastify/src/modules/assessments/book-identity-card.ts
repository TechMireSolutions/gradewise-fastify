/** The book identity card: a short AI summary of a whole PDF that is sent with its pages. */
import { stripCodeFences } from "../../ai/parse-json.js";
import { type SourcePage, formatPageLabel } from "./source-pages.js";
import { isTocPage } from "./page-headings.js";

/** One chapter entry of the compact whole-book chapter map. */
interface BookChapterMapEntry {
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

// ─── Book Identity Card helpers ──────────────────────────────────────────────

/** Distinct book identity cards attached to the given pages, in page order. */
export function uniqueBookIdentities(pages: SourcePage[]): BookIdentityCard[] {
  const seen = new Set<string>();
  const cards: BookIdentityCard[] = [];
  for (const page of pages) {
    const card = page.bookIdentity;
    if (!card) continue;
    const key = `${card.title}\u0000${card.coreThesis}`;
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push(card);
  }
  return cards;
}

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
  const cleaned = stripCodeFences(raw);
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
    const key = `${page.sourceName ?? ""}|${page.pageNumber}`;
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

export function toCardList(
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
