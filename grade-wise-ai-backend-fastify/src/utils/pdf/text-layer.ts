/**
 * Repairs the text that a PDF gives for its pages, and tells when it cannot be repaired.
 *
 * A PDF draws shapes, and its text is only a list of which shape means which letter. Programs
 * such as Canva leave most shapes of Urdu fonts out of that list, so the page looks right while
 * its text has holes. Other files have all letters, but reversed, split up or as printed shapes.
 */

/** What a PDF gives for a shape it knows no letter for: control characters, U+FFFD and private ones. */
const UNKNOWN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\uFFFD\uE000-\uF8FF]/gu;
const MIN_UNKNOWN = 5;
/** Books with odd bullets or a few symbols stay far below this, and damaged ones far above. */
const MAX_UNKNOWN_SHARE = 0.1;
/** Few words have one letter. Many of them are the remains of longer words. */
const MAX_SINGLE_LETTERS = 0.4;
const MIN_WORDS = 20;

const MARKS = /[\p{M}\u0640]/gu;
const ARABIC_WORD = /(?:(?=\p{Script=Arabic})\p{L})+/gu;
/** Arabic letters as they are printed: one character for each place in a word. */
const PRINTED_FORM = /[\uFB50-\uFDFF\uFE70-\uFEFC]/gu;

const countOf = (text: string, pattern: RegExp): number => text.match(pattern)?.length ?? 0;
const arabicWords = (text: string): string[] => text.normalize("NFKC").replace(MARKS, "").match(ARABIC_WORD) ?? [];

function singleLetterShare(text: string): number {
  const words = arabicWords(text);
  return words.length < MIN_WORDS ? 0 : words.filter((word) => word.length === 1).length / words.length;
}

/** True when letters are missing, so that nothing true can be written from the text. */
export function isBrokenText(text: string): boolean {
  const unknown = countOf(text, UNKNOWN);
  const letters = countOf(text, /\p{L}/gu);
  if (unknown >= MIN_UNKNOWN && unknown / (unknown + letters) > MAX_UNKNOWN_SHARE) return true;
  return singleLetterShare(text) > MAX_SINGLE_LETTERS;
}

// ─── Order ───────────────────────────────────────────────────────────────────

type Place = "alone" | "end" | "start" | "middle";

/** The place in a word of each printed form. Unicode lists those of one letter in this order. */
const PLACES = new Map<string, Place>();
for (const [first, last] of [[0xfb50, 0xfbff], [0xfe80, 0xfef4]] as const) {
  let letter = "";
  let position = 0;
  for (let code = first; code <= last; code++) {
    const form = String.fromCharCode(code);
    const base = form.normalize("NFKC");
    position = base === letter ? position + 1 : 0;
    letter = base;
    const place = (["alone", "end", "start", "middle"] as const)[position];
    if (place) PLACES.set(form, place);
  }
}

/** Above zero when the letters of a line are in reading order, below when they are reversed. */
function orderOfForms(line: string): number {
  // A tab alone may stand inside a word, as `joinSplitWords` explains.
  const words = line.replace(/[\p{M}\t]/gu, "").split(/\s+/);
  return words.reduce((total, word) => {
    const places = [...word].map((char) => PLACES.get(char));
    if (places.length < 2) return total;
    const startsLikeAnEnd = places[0] === "end" || places[0] === "middle";
    const endsLikeAStart = places.at(-1) === "start" || places.at(-1) === "middle";
    const edges = (places[0] === "start" ? 1 : 0) + (places.at(-1) === "end" ? 1 : 0) - (startsLikeAnEnd ? 1 : 0) - (endsLikeAStart ? 1 : 0);
    return places.reduce((score, place, i) => {
      const next = places[i + 1];
      if ((place === "start" && next === "middle") || (place === "middle" && next === "end")) return score + 1;
      if ((place === "middle" && next === "start") || (place === "end" && next === "middle")) return score - 1;
      return score;
    }, total + edges);
  }, 0);
}

/** These letters only ever end a word. */
const STARTS_WITH_LAST_LETTER = /^[ةىںے]/u;
const ENDS_WITH_LAST_LETTER = /[ةىںے]$/u;

function isPageReversed(text: string): boolean {
  const words = arabicWords(text).filter((word) => word.length > 1);
  const starts = words.filter((word) => STARTS_WITH_LAST_LETTER.test(word)).length;
  return starts >= MIN_UNKNOWN && starts > 3 * words.filter((word) => ENDS_WITH_LAST_LETTER.test(word)).length;
}

const MIRRORED: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "«": "»", "»": "«", "{": "}", "}": "{" };

/** Turns a reversed line round. Numbers and Latin words in it were never reversed. */
function reverseLine(line: string): string {
  // Marks may stand before or after their letter; in both cases they must end up after it.
  const marksComeFirst = /(?:^|\s)\p{M}/u.test(line);
  const pieces = line.match(marksComeFirst ? /[\p{Nd}\p{Script=Latin}]+(?:[.,:/-][\p{Nd}\p{Script=Latin}]+)*|./gsu : /[\p{Nd}\p{Script=Latin}]+(?:[.,:/-][\p{Nd}\p{Script=Latin}]+)*|.\p{M}*/gsu);
  return (pieces ?? []).reverse().map((piece) => MIRRORED[piece] ?? piece).join("");
}

function restoreOrder(text: string): string {
  if (!/\p{Script=Arabic}/u.test(text)) return text;
  const isReversed = isPageReversed(text);
  return text
    .split("\n")
    .map((line) => {
      const order = orderOfForms(line);
      const isLineReversed = order === 0 ? isReversed && /\p{Script=Arabic}/u.test(line) : order < 0;
      return isLineReversed ? reverseLine(line) : line;
    })
    .join("\n");
}

// ─── Letters ─────────────────────────────────────────────────────────────────

/** Printed forms become ordinary letters. Marks with a form of their own come with a space, which would split the word. */
const toLetters = (text: string): string => text.replace(PRINTED_FORM, (form) => form.normalize("NFKC").replace(/^[ \u0640](?=\p{M})/u, ""));

/**
 * The reader puts a tab wherever two pieces of a line are apart, which in some Arabic fonts is
 * between the letters of a word. Real gaps then have a space as well, unlike the cells of a table.
 */
function joinSplitWords(text: string): string {
  if (singleLetterShare(text) <= MAX_SINGLE_LETTERS) return text;
  const joined = text.replace(/(?<=[\p{Script=Arabic}\p{M}\u0640])\t(?=[\p{Script=Arabic}\p{M}\u0640])/gu, "");
  return singleLetterShare(joined) <= MAX_SINGLE_LETTERS ? joined : text;
}

/** One page. A text with missing letters comes back unchanged. */
function repairPage(text: string): string {
  const repaired = joinSplitWords(toLetters(restoreOrder(text)));
  return isBrokenText(repaired) ? text : repaired.replace(UNKNOWN, "").trim();
}

// ─── Order of the words ──────────────────────────────────────────────────────

const LEADING_STOP = /^([.،؛؟:!۔]+)(?!\p{Nd})(.*)$/su;
const TRAILING_STOP = /[.،؛؟:!۔]$/u;
const isArabicLine = (line: string): boolean => /\p{Script=Arabic}/u.test(line);

/** In some files every word is right, but each line starts with its last one. The full stops show it. */
function areWordsReversed(pages: readonly string[]): boolean {
  const lines = pages.filter((page) => !isBrokenText(page)).flatMap((page) => page.split("\n")).map((line) => line.trim()).filter(isArabicLine);
  const starts = lines.filter((line) => LEADING_STOP.test(line)).length;
  return starts >= 5 && starts > 3 * lines.filter((line) => TRAILING_STOP.test(line)).length;
}

function reverseWords(line: string): string {
  if (!isArabicLine(line)) return line;
  // Words of another script that follow each other stay as they are.
  const groups = line.match(/[^\s\p{Script=Arabic}]*\p{Script=Latin}[^\s\p{Script=Arabic}]*(?:\s+[^\s\p{Script=Arabic}]*\p{Script=Latin}[^\s\p{Script=Arabic}]*)*|\S+/gu) ?? [];
  return groups.reverse().map((word) => word.replace(LEADING_STOP, "$2$1")).join(" ");
}

/** The texts of a document's pages in reading order. One with missing letters (`isBrokenText`) comes back unchanged. */
export function repairPages(rawPages: readonly string[]): string[] {
  const pages = rawPages.map(repairPage);
  if (!areWordsReversed(pages)) return pages;
  return pages.map((page) => (isBrokenText(page) ? page : page.split("\n").map(reverseWords).join("\n")));
}
