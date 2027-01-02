/** Turns a web page into plain text. Every step is linear, because the page can come from anyone. */
import { MIN_ENTRY_SHARE, entryShare, isBackMatterHeading, isLinksHeading } from "./back-matter.js";
import { removeMarkedParts } from "./html-marked-parts.js";
import { tidyText } from "./text-excerpts.js";

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…",
  lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", times: "×", divide: "÷", deg: "°", plusmn: "±",
};

/** Parts of a page that are never its content. */
const HIDDEN_PART = /<!--|<(script|style|svg|noscript|nav|header|footer|iframe|aside|form|button|select|template)\b/g;
/** Of these not even a visitor sees the text. */
const NEVER_TEXT = /<!--|<(script|style|svg|noscript|iframe|select|template)\b/g;
/** Tags inside a sentence. All others end a line. */
const INLINE_TAG =
  /^(?:a|abbr|b|bdi|bdo|big|cite|code|data|del|dfn|em|font|i|img|ins|kbd|label|mark|q|rp|rt|ruby|s|samp|small|span|strong|sub|sup|time|tt|u|var|wbr)$/;
const CELL_TAG = /^t[dh]$/;

/** Marks that are not in any page, for what the text alone no longer shows. */
const SUPERSCRIPT = "\u0001";
const LINK_START = "\u0002";
const LINK_END = "\u0003";
const LINK_TEXT = /\u0002[^\u0003]*\u0003?/g;
const MARKS = /[\u0001-\u0003]/g;

/** The content part of a page is used only when it has at least this much text. */
const MIN_MAIN_LENGTH = 500;
/** This many lines in a row that are only links are a menu. */
const MENU_LINES = 3;
/** So are this many links side by side, without a word between them. */
const MENU_LINKS = 6;
/** A wrong guess must never leave an exam without content. */
const MIN_KEPT = 0.3;

export function decodeEntity(entity: string, body: string): string {
  if (!body.startsWith("#")) return NAMED_ENTITIES[body.toLowerCase()] ?? " ";
  const code = /^#x/i.test(body) ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity;
}

// ASCII letters only: other letters can change length in lower case and shift the positions.
const toLowerAscii = (html: string): string => html.replace(/[A-Z]+/g, (letters) => letters.toLowerCase());

function removeHiddenParts(html: string, parts: RegExp): string {
  const lower = toLowerAscii(html);
  const unclosed = new Set<string>();
  let text = "";
  let from = 0;
  for (const match of lower.matchAll(parts)) {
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

const HAS_TEXT = /[\p{L}\p{Nd}]/u;
/** A line that is only about who owns the page. A lesson on copyright has none of these forms. */
const LEGAL_LINE =
  /(?:\bcopyright|©|\(c\))\s*(?:©|\(c\)|[12]\p{Nd}{3})|^©|\ball rights reserved\b|جملہ حقوق.{0,40}محفوظ|جميع الحقوق محفوظة|(?:کلیه|کلیهٔ|تمامی|همه) حقوق.{0,80}(?:محفوظ|متعلق)/iu;
const LEGAL_PAGE = /\b(?:terms (?:of|and) (?:use|service|conditions)|privacy (?:policy|notice)|cookies?(?: policy)?)\b/gi;
const MAX_LEGAL_LINE = 400;

const isLegal = (line: string): boolean =>
  line.length <= MAX_LEGAL_LINE && (LEGAL_LINE.test(line) || (line.match(LEGAL_PAGE)?.length ?? 0) >= 2);

/** Menus and lists of related pages are lines that hold nothing but links, with symbols between them. */
function removeMenus(lines: string[]): string[] {
  const links = lines.map((line) => {
    const count = line.split(LINK_START).length - 1;
    if (HAS_TEXT.test(line.replace(LINK_TEXT, ""))) return -1;
    return count;
  });
  const kept: string[] = [];
  for (let i = 0; i < lines.length; ) {
    let end = i;
    let linkLines = 0;
    let most = 0;
    while (end < lines.length && (links[end] ?? -1) >= 0) {
      if (links[end]) linkLines += 1;
      most = Math.max(most, links[end] ?? 0);
      end += 1;
    }
    if (linkLines < MENU_LINES && most < MENU_LINKS) kept.push(...lines.slice(i, Math.max(end, i + 1)));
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

function toLines(html: string, hidden = HIDDEN_PART): string[] {
  return replaceTags(removeHiddenParts(html.replace(MARKS, " "), hidden))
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

const plainLine = (line: string): string => line.replace(MARKS, "").trim();

/** What stands above the title of the page is its banner. Sure is only a title that the browser tab shows as well. */
function removeBanner(lines: string[], pageTitle: string): string[] {
  const titles = lines.map((line) => (headingLevel(plainLine(line)) === 1 ? plainLine(line).replace(/^#\s*/, "") : ""));
  const named = titles.findIndex((title) => title.length > 2 && pageTitle.includes(title));
  const start = named >= 0 ? named : titles.findIndex((title) => HAS_TEXT.test(title));
  if (start <= 0) return lines;
  const size = (part: string[]) => part.reduce((sum, line) => sum + plainLine(line).length, 0);
  const share = size(lines.slice(start)) / size(lines);
  return share >= (named >= 0 ? MIN_KEPT : 0.5) ? lines.slice(start) : lines;
}

/** Headings whose menu or list was removed. One above a smaller heading is a chapter. */
const removeEmptyHeadings = (lines: string[]): string[] =>
  lines.filter((line, i) => {
    const level = headingLevel(plainLine(line));
    const next = lines[i + 1];
    const nextLevel = next === undefined ? 1 : headingLevel(plainLine(next));
    return level <= 1 || nextLevel === 0 || nextLevel > level;
  });

const readWithout = (lines: string[], pageTitle: string): string =>
  toPlainText(removeEmptyHeadings(removeBackSections(removeMenus(removeBanner(lines, pageTitle))).filter((line) => !isLegal(plainLine(line)))));

function readPart(html: string, title: string): string {
  // Without tags it is a text file, whose line breaks count.
  if (!/<[a-z!/]/i.test(html)) return toPlainText(html.replace(/&(#?[a-z0-9]{1,10});/gi, decodeEntity).split("\n"));
  const lines = toLines(html);
  const whole = toPlainText(lines);
  // Some pages are mostly menus, so the text of links does not count as lost.
  const ownText = lines.reduce((sum, line) => sum + line.replace(LINK_TEXT, "").trim().length, 0);
  const isEnough = (text: string) => text.length >= Math.max(ownText * MIN_KEPT, Math.min(whole.length * MIN_KEPT, MIN_MAIN_LENGTH));
  // Some websites give their content the same names as others give their adverts.
  const strict = readWithout(toLines(removeMarkedParts(html)), title);
  if (isEnough(strict)) return strict;
  const cleaned = readWithout(lines, title);
  return isEnough(cleaned) ? cleaned : whole;
}

export function htmlToText(html: string): string {
  const main = findMainPart(html);
  const title = htmlTitle(html);
  const text = main && readPart(main, title);
  return text && text.length >= MIN_MAIN_LENGTH ? text : readPart(html, title);
}

/** All of the text that a visitor sees, with menus and adverts, to show what was left out of it. */
export const wholeHtmlText = (html: string): string => (/<[a-z!/]/i.test(html) ? toPlainText(toLines(html, NEVER_TEXT)) : "");

/** What a website shows to programs instead of the page. */
const BLOCK_PAGE =
  /\b(?:(?:verify|confirm|prove)(?: that)? you(?:'|’)?(?: a)?re (?:a |not a )?(?:human|robot)|checking your browser|(?:enable|requires?|turn on) javascript|javascript (?:is|and cookies) (?:disabled|required|to continue)|client challenge|just a moment|attention required|access (?:to this page has been )?denied|unusual traffic|are you a robot|required part of this site couldn(?:'|’)t load|complete the captcha)\b/i;
/** A lesson that mentions such a sentence is longer. */
const MAX_BLOCK_PAGE = 1_500;

export const isBlockPage = (text: string): boolean => text.length <= MAX_BLOCK_PAGE && BLOCK_PAGE.test(text);

export function htmlTitle(html: string): string {
  const start = html.search(/<title\b/i);
  const end = start < 0 ? -1 : html.slice(start).search(/<\/title/i);
  return end < 0 ? "" : toPlainText(toLines(html.slice(start, start + end))).replace(/\s+/g, " ").slice(0, 200);
}
