/** Cuts long source texts at sentence ends, because every character sent to the AI costs money. */

/** The end of a sentence, in the Latin and Arabic scripts. */
const SENTENCE_END = /[.!?۔؟][)"'”»\]]*\s+/g;
const LINE_END = /\n/g;
/** An excerpt may end this much before its limit to finish a sentence. */
const MIN_FILLED = 0.6;

/** Removes extra spaces and empty lines. Line breaks stay: tables and formulas need them. */
export const tidyText = (text: string): string =>
  text.replace(/[^\S\n]+/g, " ").replace(/ ?\n\s*/g, "\n").trim();

const endsOf = (text: string, pattern: RegExp): number[] =>
  [...text.matchAll(pattern)].map((match) => match.index + match[0].length);

/** The first part of a text, up to a sentence end where possible. */
function cutAtSentence(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const isLongEnough = (end: number) => end >= limit * MIN_FILLED;
  // One character more, so that a sentence ending exactly at the limit counts.
  const window = text.slice(0, limit + 1);
  const end = [
    endsOf(window, SENTENCE_END).at(-1) ?? 0,
    window.lastIndexOf("\n"),
    window.lastIndexOf(" "),
  ].find(isLongEnough);
  return text.slice(0, end ?? limit).slice(0, limit).trim();
}

/** A part of the text no longer than `limit`, from a random sentence on, so that no part is always left out. */
export function takeExcerpt(source: string, limit: number, random: () => number = Math.random): string {
  const text = tidyText(source);
  if (text.length <= limit) return text;
  const sentences = endsOf(text, SENTENCE_END);
  const starts = [0, ...(sentences.length > 0 ? sentences : endsOf(text, LINE_END))];
  const lastFull = text.length - limit;
  // The first start after that reaches the end of the text.
  const usable = starts.filter((start, i) => start <= lastFull || (starts[i - 1] ?? 0) <= lastFull);
  const isTail = (start: number) => start > lastFull && text.length - start < limit * MIN_FILLED;
  const choices = usable.filter((start) => !isTail(start));
  return cutAtSentence(text.slice(choices[Math.floor(random() * choices.length)] ?? 0), limit);
}

/** Splits a text into at most `count` parts of similar length, none shorter than about `minLength`. */
export function splitText(source: string, count: number, minLength: number): string[] {
  const parts: string[] = [];
  let rest = tidyText(source);
  for (let left = Math.min(count, Math.ceil(rest.length / minLength)); left > 1 && rest; left--) {
    const part = cutAtSentence(rest, Math.ceil(rest.length / left));
    parts.push(part);
    rest = rest.slice(part.length).trim();
  }
  return rest ? [...parts, rest] : parts;
}
