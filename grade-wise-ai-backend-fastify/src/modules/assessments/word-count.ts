/** Counts words as the exam screen does. Both apps are tested with `word-count.cases.json`. */

/** Words of every exam language are kept apart by spaces. */
const WORD = /\S+/g;

/** More than any real word has. It stops text without spaces from being one endless word. */
const MAX_CHARS_PER_WORD = 20;

export const countWords = (text: string): number => text.match(WORD)?.length ?? 0;

/** The part of an answer that is marked: its first `limit` words, as they were written. */
export function takeWords(text: string, limit: number): string {
  let end = 0;
  let count = 0;
  for (const word of text.matchAll(WORD)) {
    if (++count > limit) break;
    end = word.index + word[0].length;
  }
  return text.slice(0, Math.min(end, limit * MAX_CHARS_PER_WORD));
}
