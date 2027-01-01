/** Cuts a passage out of the linked content, word for word. Only spaces and line breaks may change. */
import { splitSentences } from "./text-excerpts.js";
import { countWords } from "./word-count.js";

/** A line this much shorter than the long lines of its page ends a paragraph. */
const FULL_LINE = 0.8;
/** An excerpt may be this much longer than asked, to finish a sentence. */
const MAX_LENGTH = 1.2;
/** Shorter paragraphs are headings, captions and list items, which are no beginning for a passage. */
const MIN_OPENING_WORDS = 8;

const ENDS_SENTENCE = /[.!?۔؟][)"'”»\]]*$/;
const STARTS_LOWERCASE = /^\p{Ll}/u;

/** Joins the lines of a printed page to paragraphs again. */
export function toParagraphs(page: string): string {
  const lines = page.split("\n").map((line) => line.trim()).filter(Boolean);
  const lengths = lines.map((line) => line.length).sort((a, b) => a - b);
  const full = (lengths[Math.floor(lengths.length * 0.9)] ?? 0) * FULL_LINE;
  return lines
    .map((line, i) => {
      const next = lines[i + 1];
      const goesOn = next !== undefined && (line.length >= full || STARTS_LOWERCASE.test(next));
      return `${line}${goesOn ? " " : "\n"}`;
    })
    .join("")
    .trim();
}

interface Sentence {
  text: string;
  words: number;
  /** The first of its paragraph. */
  opens: boolean;
}

const toSentences = (text: string): Sentence[] =>
  text.split("\n").flatMap((paragraph) => {
    // Web pages mark their headings like this.
    const own = splitSentences(paragraph.replace(/^#+\s*/, "").trim());
    return own.map((sentence, i) => ({ text: sentence, words: countWords(sentence), opens: i === 0 }));
  });

/** The sentences from `start` on, until there are about as many words as asked. */
function takeFrom(sentences: readonly Sentence[], start: number, length: number): Sentence[] {
  const taken: Sentence[] = [];
  let words = 0;
  for (const sentence of sentences.slice(start)) {
    if (words >= length || (words > 0 && words + sentence.words > length * MAX_LENGTH)) break;
    taken.push(sentence);
    words += sentence.words;
  }
  // A heading or an unfinished line at the end belongs to what follows.
  const end = taken.findLastIndex(({ text }) => ENDS_SENTENCE.test(text));
  return end >= 0 ? taken.slice(0, end + 1) : taken;
}

const join = (sentences: readonly Sentence[]): string =>
  sentences.map(({ text, opens }, i) => `${i === 0 ? "" : opens ? "\n" : " "}${text}`).join("");

/**
 * A random excerpt of about `length` words that starts a paragraph and ends with a sentence. `used` are
 * the excerpts of the same exam, which do not come again while there is other text. Null without any text.
 */
export function takeExcerpt(
  texts: readonly string[],
  length: number,
  used: readonly string[] = [],
  random: () => number = Math.random
): string | null {
  const isUsed = (excerpt: string) => used.some((other) => splitSentences(excerpt).some((sentence) => sentence.length > 20 && other.includes(sentence)));
  const sources = texts.map(toSentences).filter((sentences) => sentences.length > 0);

  const openings = sources.flatMap((sentences) => {
    let left = sentences.reduce((sum, { words }) => sum + words, 0);
    return sentences.flatMap((sentence, start) => {
      const isLongEnough = left >= length;
      left -= sentence.words;
      const isOpening = sentence.opens && sentence.words >= MIN_OPENING_WORDS && !STARTS_LOWERCASE.test(sentence.text);
      return isLongEnough && isOpening ? [{ sentences, start }] : [];
    });
  });
  while (openings.length > 0) {
    const [opening] = openings.splice(Math.floor(random() * openings.length), 1);
    if (!opening) break;
    const excerpt = join(takeFrom(opening.sentences, opening.start, length));
    if (!isUsed(excerpt)) return excerpt;
  }

  // Too little text, or none that starts well: the longest source from its beginning.
  const whole = sources.map((sentences) => join(takeFrom(sentences, 0, length))).sort((a, b) => b.length - a.length);
  const cut = whole.find((excerpt) => !isUsed(excerpt)) ?? whole[0];
  return cut?.split(/(?<=\s)/).slice(0, Math.ceil(length * MAX_LENGTH)).join("").trim() || null;
}
