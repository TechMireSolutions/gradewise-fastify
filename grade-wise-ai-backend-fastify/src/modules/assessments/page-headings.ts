/** Finds chapter and section headings in PDF page text, without any AI call. */
import { isContentsHeading } from "./front-matter.js";
import type { SourcePage } from "./source-pages.js";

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

export const isChapterHeading = (line: string): boolean => parseChapterHeading(line) !== null;

function looksLikeTocLine(rawLine: string): boolean {
  const line = rawLine.trim();
  return (
    /(?:\.{2,}|…{2,})\s*\p{Nd}+\s*$/u.test(line) ||
    /^\p{Nd}+(?:\.\p{Nd}+)*\s+.+\s+\p{Nd}{1,4}$/u.test(line)
  );
}

export function isTocPage(text: string): boolean {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 15);
  if (lines.some(isContentsHeading)) return true;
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
    const key = page.sourceName ?? "";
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
