/** Turns a web page into plain text. Every step is linear, because the page can come from anyone. */
import { MIN_ENTRY_SHARE, entryShare, isBackMatterHeading, isLinksHeading } from "./back-matter.js";
import { tidyText } from "./text-excerpts.js";

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", times: "×", divide: "÷", deg: "°", plusmn: "±",
};

/** Parts of a page that are never its content. */
const HIDDEN_PART = /<!--|<(script|style|svg|noscript|nav|header|footer|iframe|aside|form|button|select|template)\b/g;
/** Tags inside a sentence. All others end a line. */
const INLINE_TAG =
  /^(?:a|abbr|b|bdi|bdo|big|cite|code|data|del|dfn|em|font|i|img|ins|kbd|label|mark|q|rp|rt|ruby|s|samp|small|span|strong|sub|sup|time|tt|u|var|wbr)$/;
const CELL_TAG = /^t[dh]$/;

/** Marks that are not in any page, for what the text alone no longer shows. */
const SUPERSCRIPT = "\u0001";
const LINK_START = "\u0002";
const LINK_END = "\u0003";
const MARKS = /[\u0001-\u0003]/g;

/** The content part of a page is used only when it has at least this much text. */
const MIN_MAIN_LENGTH = 500;
/** This many lines in a row that are only links are a menu. */
const MENU_LINES = 3;
/** A wrong guess must never leave an exam without content. */
const MIN_KEPT = 0.3;

function decodeEntity(entity: string, body: string): string {
  if (!body.startsWith("#")) return NAMED_ENTITIES[body.toLowerCase()] ?? " ";
  const code = /^#x/i.test(body) ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
}

// ASCII letters only: other letters can change length in lower case and shift the positions.
const toLowerAscii = (html: string): string => html.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());

function removeHiddenParts(html: string): string {
  const lower = toLowerAscii(html);
  const unclosed = new Set<string>();
  let text = "";
  let from = 0;
  for (const match of lower.matchAll(HIDDEN_PART)) {
    if (match.index < from) continue;
    const end = match[1] ? `</${match[1]}` : "-->";
    if (unclosed.has(end)) continue;
    const closedAt = lower.indexOf(end, match.index);
    if (closedAt < 0) {
      unclosed.add(end);
      continue;
    }
    text += `${html.slice(from, match.index)} `;
    const tagEnd = match[1] ? lower.indexOf(">", closedAt) + 1 : closedAt + end.length;
    from = tagEnd || html.length;
  }
  return text + html.slice(from);
}

/** The part of the page inside `<main>` or `<article>`, if it has one. */
function findMainPart(html: string): string | null {
  const lower = toLowerAscii(html);
  for (const tag of ["main", "article"]) {
    const start = lower.search(new RegExp(`<${tag}[\\s>]`));
    const end = lower.lastIndexOf(`</${tag}`);
    if (start >= 0 && end > start) return html.slice(start, end);
  }
  return null;
}

/** The position after a tag's ">", which may also stand inside a quoted attribute. -1 when the tag never ends. */
function findTagEnd(html: string, from: number): number {
  let quote = "";
  for (let at = from; at < html.length; at++) {
    const char = html[at] ?? "";
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === ">") return at + 1;
    else if ((char === '"' || char === "'") && html[at - 1] === "=") quote = char;
  }
  return -1;
}

function describeTag(tag: string): string {
  const [, close = "", name = ""] = /^<(\/?)([a-z][a-z0-9]*)/i.exec(tag) ?? [];
  const lower = name.toLowerCase();
  if (lower === "a") return close ? LINK_END : LINK_START;
  if (lower === "sup") return close ? "" : SUPERSCRIPT;
  if (/^h[1-6]$/.test(lower)) return close ? "\n" : `\n${"#".repeat(Number(lower[1]))} `;
  if (CELL_TAG.test(lower)) return " ";
  return INLINE_TAG.test(lower) ? "" : "\n";
}

/** Replaces tags by line breaks, heading marks or nothing. */
function replaceTags(html: string): string {
  const pieces: string[] = [];
  let from = 0;
  let trustsQuotes = true;
  for (let at = html.indexOf("<"); at >= 0; at = html.indexOf("<", from)) {
    const isTag = /[a-z/!?]/i.test(html[at + 1] ?? "");
    let end = isTag && trustsQuotes ? findTagEnd(html, at) : -1;
    if (isTag && end < 0) {
      // A quote is never closed. Looking for it again at every tag would take forever.
      trustsQuotes = false;
      end = html.indexOf(">", at) + 1;
      if (end === 0) break;
    }
    pieces.push(html.slice(from, at).replace(/\s+/g, " "));
    pieces.push(isTag ? describeTag(html.slice(at, Math.min(end, at + 20))) : "<");
    from = isTag ? end : at + 1;
  }
  pieces.push(html.slice(from).replace(/\s+/g, " "));
  return pieces.join("");
}

/** Menus and lists of related pages are lines that hold nothing but links. */
function removeMenus(lines: string[]): string[] {
  const isOnlyLinks = lines.map((line) => {
    if (!line.includes(LINK_START)) return false;
    return !/[\p{L}\p{Nd}]/u.test(line.replace(/\u0002[^\u0003]*\u0003?/g, ""));
  });
  const kept: string[] = [];
  for (let i = 0; i < lines.length; ) {
    let end = i;
    while (isOnlyLinks[end]) end++;
    if (end - i < MENU_LINES) kept.push(...lines.slice(i, Math.max(end, i + 1)));
    i = Math.max(end, i + 1);
  }
  return kept;
}

const headingLevel = (line: string): number => /^#+/.exec(line)?.[0].length ?? 0;

/** Enough lines to tell a list of references from ordinary text. */
const ENTRIES_CHECKED = 20;

/** Leaves out the sections with references and links, each up to the next heading of the same level. */
function removeBackSections(lines: string[]): string[] {
  const plain = lines.map((line) => line.replace(MARKS, "").trim());
  // Many pages write "References" as a bold line instead of a heading.
  const levels = plain.map((line) => headingLevel(line) || (isBackMatterHeading(line) ? 6 : 0));
  /** Where a section ends, by the level of its heading. Filled from the last line up. */
  const nextHeading: number[] = Array(7).fill(lines.length);
  const ends = levels.map(() => 0);
  for (let i = lines.length - 1; i >= 0; i--) {
    const level = levels[i] ?? 0;
    ends[i] = nextHeading[level] ?? lines.length;
    if (level > 0) nextHeading.fill(i, level);
  }

  let hiddenUntil = 0;
  return lines.filter((_line, i) => {
    const heading = plain[i] ?? "";
    if (i < hiddenUntil) return false;
    if (!levels[i]) return true;
    const end = ends[i] ?? 0;
    const isList =
      isBackMatterHeading(heading) &&
      entryShare(plain.slice(i + 1, Math.min(end, i + 1 + ENTRIES_CHECKED))) >= MIN_ENTRY_SHARE;
    if (!isList && !isLinksHeading(heading)) return true;
    hiddenUntil = end;
    return false;
  });
}

function toLines(html: string): string[] {
  return replaceTags(removeHiddenParts(html.replace(MARKS, " ")))
    .replace(/&(#?[a-z0-9]{1,10});/gi, decodeEntity)
    .replace(/https?:\/\/[^\s\u0001-\u0003]+/g, " ")
    .replace(/\b[a-f0-9]{24,}\b/gi, " ")
    .split("\n")
    .filter((line) => line.replace(MARKS, "").trim());
}

function toPlainText(lines: string[]): string {
  const text = lines
    .join("\n")
    // Footnote marks and edit links.
    .replace(/\u0001?\u0002?\[[\u0002\s]*(?:\p{Nd}{1,3}|(?:note|nb) \p{Nd}+|citation needed|edit)[\u0003\s]*\][\u0003]*/giu, "")
    // "18th" is no power, "x²" is.
    .replace(/\u0001(?=\s|(?:st|nd|rd|th)\b)/g, "")
    .replaceAll(SUPERSCRIPT, "^")
    .replace(MARKS, "")
    .replace(/^#+[^\S\n]*$/gm, "");
  return tidyText(text);
}

function readPart(html: string): string {
  // Without tags it is a text file, whose line breaks count.
  if (!/<[a-z!/]/i.test(html)) return toPlainText(html.replace(/&(#?[a-z0-9]{1,10});/gi, decodeEntity).split("\n"));
  const lines = toLines(html);
  const whole = toPlainText(lines);
  const cleaned = toPlainText(removeBackSections(removeMenus(lines)));
  return cleaned.length < whole.length * MIN_KEPT ? whole : cleaned;
}

export function htmlToText(html: string): string {
  const main = findMainPart(html);
  const text = main && readPart(main);
  return text && text.length >= MIN_MAIN_LENGTH ? text : readPart(html);
}

export function htmlTitle(html: string): string {
  const start = html.search(/<title\b/i);
  const end = start < 0 ? -1 : html.slice(start).search(/<\/title/i);
  return end < 0 ? "" : toPlainText(toLines(html.slice(start, start + end))).replace(/\s+/g, " ").slice(0, 200);
}
