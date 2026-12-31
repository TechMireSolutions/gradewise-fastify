/** Splits source texts at sentence ends, because every character sent to the AI costs money. */

/** The end of a sentence, in the Latin and Arabic scripts. */
const SENTENCE_END = /[.!?۔؟][)"'”»\]]*\s+/g;
/** A part may end this much before its limit to finish a sentence. */
const MIN_FILLED = 0.6;

/** Removes extra spaces and empty lines. Line breaks stay: tables and formulas need them. */
export const tidyText = (text: string): string =>
  text.replace(/[^\S\n]+/g, " ").replace(/ ?\n\s*/g, "\n").trim();

export const splitSentences = (text: string): string[] => text.split(/(?<=[.!?۔؟][)"'”»\]]*)\s+/).filter(Boolean);

/** Where the first part of a text ends: after a heading's text, a sentence, a line or a word, as near the limit as possible. */
function findCut(text: string, limit: number): number {
  // One character more, so that a sentence ending exactly at the limit counts.
  const window = text.slice(0, limit + 1);
  const sentenceEnds = [...window.matchAll(SENTENCE_END)].map((match) => match.index + match[0].length);
  const ends = [window.lastIndexOf("\n#"), sentenceEnds.at(-1) ?? 0, window.lastIndexOf("\n"), window.lastIndexOf(" ")];
  return Math.min(limit, ends.find((end) => end >= limit * MIN_FILLED) ?? limit);
}

/** Splits a text into parts of similar length, none longer than `limit`. No text is lost. */
export function chunkText(source: string, limit: number): string[] {
  const chunks: string[] = [];
  let rest = tidyText(source);
  while (rest.length > limit) {
    // Slightly more than an equal share, so that the last part is not a crumb or an extra one.
    const share = Math.ceil((rest.length / Math.ceil(rest.length / limit)) * 1.15);
    const cut = findCut(rest, Math.min(limit, share));
    chunks.push(rest.slice(0, cut).trim());
    rest = rest.slice(cut).trim();
  }
  return rest ? [...chunks, rest] : chunks;
}
