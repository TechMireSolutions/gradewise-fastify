/** The order of a question's choices, and the letters some of them bring along. */
import { shuffledOutOfOrder } from "./shuffle.js";

/** Choices such as "All of the above" only make sense in last place. */
const STAYS_LAST = new RegExp(
  [
    /\b(?:all|none|both|neither) of (?:the above|these|them)\b/,
    /مذکورہ بالا|درج بالا|مندرجہ بالا|ان میں سے کوئی (?:بھی )?نہیں|یہ (?:سب|تمام)/,
    /(?:مما|ما) (?:سبق|ذكر)|جميع الإجابات/,
    /همهٔ?ی?[\s\u200c](?:موارد|گزینه)|هیچ[\s\u200c]?(?:کدام|یک)|موارد بالا/,
  ]
    .map(({ source }) => source)
    .join("|"),
  "i"
);
/** Choices such as "Both A and B" name letters, so their order must not change. */
const NAMES_LETTERS = /\b[A-F]\s*(?:and|or|&|,)\s*[A-F]\b/;

/** Removes "A.", "B)" and so on when the choices already carry their own letters. */
export function stripOwnLetters(options: string[]): string[] {
  const pattern = /^\(?([A-H])[.):]\s+/i;
  const hasLetters = options.every(
    (option, index) => pattern.exec(option)?.[1]?.toUpperCase() === String.fromCharCode(65 + index)
  );
  return hasLetters && options.length > 1 ? options.map((option) => option.replace(pattern, "")) : options;
}

/** Mixes the choices, except where their place or letter matters. */
export function reorderOptions(options: string[], random: () => number): string[] {
  if (options.some((option) => NAMES_LETTERS.test(option))) return options;
  const last = options.filter((option) => STAYS_LAST.test(option));
  const rest = options.filter((option) => !STAYS_LAST.test(option));
  return [...shuffledOutOfOrder(rest, random), ...last];
}
