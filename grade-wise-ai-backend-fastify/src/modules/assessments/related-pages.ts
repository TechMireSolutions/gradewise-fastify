/** Finds a page that has something to do with another one, by the words they share. */
import type { SourcePage } from "./source-pages.js";

/** Long words carry the subject. Short ones, such as "with" and "اور", are in every text. */
const WORD = /\p{Script=Latin}{6,}|(?:(?=\p{Script=Arabic})\p{L}){4,}|(?:(?![\p{Script=Latin}\p{Script=Arabic}])\p{L}){4,}/gu;
/** A line that only names where something was quoted from. Two pages that quote one book may have nothing else in common. */
const CITATION = /^\s*[([].*[)\]]\s*$/gmu;
/** A word on more pages than this, such as the name of the subject, connects nothing. */
const MAX_PAGE_SHARE = 1 / 3;
const MIN_PAGES_TO_JUDGE = 4;
/** In real books pages side by side often share this much, and pages far apart hardly ever. */
const MIN_SHARED_WORDS = 3;
const MIN_SHARED_PART = 0.15;

const wordsOf = ({ text }: SourcePage): string[] => [
  ...new Set(text.replace(CITATION, "").normalize("NFKC").replace(/\p{M}/gu, "").toLowerCase().match(WORD) ?? []),
];

/** The candidate that shares most with `page`, or nothing when none of them is about the same things. */
export function findRelatedPage(page: SourcePage, candidates: readonly SourcePage[]): SourcePage | undefined {
  const all = [page, ...candidates].map(wordsOf);
  const pagesWith = new Map<string, number>();
  for (const word of all.flat()) pagesWith.set(word, (pagesWith.get(word) ?? 0) + 1);
  const isTelling = (word: string) => all.length < MIN_PAGES_TO_JUDGE || (pagesWith.get(word) ?? 0) <= Math.max(2, all.length * MAX_PAGE_SHARE);

  const [own = [], ...others] = all.map((words) => words.filter(isTelling));
  let best: { candidate?: SourcePage; part: number } = { part: 0 };
  candidates.forEach((candidate, i) => {
    const words = new Set(others[i]);
    const shared = own.filter((word) => words.has(word)).length;
    const part = shared / Math.max(1, Math.min(own.length, words.size));
    if (shared >= MIN_SHARED_WORDS && part >= MIN_SHARED_PART && part > best.part) best = { candidate, part };
  });
  return best.candidate;
}
