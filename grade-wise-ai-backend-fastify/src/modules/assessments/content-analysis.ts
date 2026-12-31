/** Counts what a source offers for questions, with rules only: no AI call and no cost. */
import { isFullPart, splitContent } from "./content-chunks.js";
import { splitSentences } from "./text-excerpts.js";

export interface ContentAnalysis {
  /** Parts with enough text for one question of their own. */
  parts: number;
  words: number;
  /** Sentences that explain a term: good for matching and filling in blanks. */
  terms: number;
  /** Sentences with a number or a date: good for true or false. */
  facts: number;
  /** Sentences about causes and results: good for short answers. */
  reasons: number;
}

const TERM = new RegExp(
  [
    // "Osmosis is the ...", but not "It is the ..."
    String.raw`^(?!(?:it|this|that|these|those|there|he|she|they|we|you|i|what|which|who|here|one|if|when)\b)[\p{L}\p{M}][\p{L}\p{M}\p{Nd} ,()'’/-]{1,70}? (?:(?:is|are) (?:an?|the|any|called|known as|defined as)|means|refers? to|(?:is|are) (?:called|known|defined))\b`,
    // Urdu
    String.raw`(?:کہلات[اےی]|کہا جاتا|کہتے ہیں|سے مراد|کی تعریف)`,
    // Arabic
    String.raw`(?:[يت]ُ?عرَ?ّ?ف .{0,60}?(?:بأن|على أن)|[يت]ُ?سم[ىّ]|يُ?قصد ب|(?:^|\s)(?:هو|هي) عبارة عن|عبارة عن)`,
    // Persian
    String.raw`(?:عبارت است از|نامیده می|گفته می[\u200c ]?شود|تعریف می|به معنای)`,
  ].join("|"),
  "iu"
);
const FACT = /\p{Nd}{2}|\p{Nd}\s?[%٪]|\bper cent\b|\bpercent\b/iu;
const REASON =
  /\b(?:because|therefore|thus|hence|consequently|as a result|due to|caus(?:e|es|ed|ing)|leads? to|led to|results? in|resulted in|so that|in order to)\b|کیونکہ|اس لیے|اس لئے|وجہ سے|کے نتیجے|لہٰذا|لہذا|لأن|بسبب|[يت]ؤدي|نتيجة|لذلك|وبالتالي|زیرا|به دلیل|باعث|در نتیجه|بنابراین|منجر/iu;
/** Shorter pieces are headings and table cells; longer ones are tables without full stops. */
const MIN_SENTENCE = 25;
const MAX_SENTENCE = 600;

/** `texts` are the cleaned pages of a source. */
export function analyseContent(texts: readonly string[]): ContentAnalysis {
  const chunks = texts.flatMap(splitContent);
  const full = chunks.filter(isFullPart).length;
  const sentences = texts
    .flatMap((text) => splitSentences(text.replace(/^#.*$/gm, "").replace(/\s+/g, " ").trim()))
    .filter(({ length }) => length >= MIN_SENTENCE && length <= MAX_SENTENCE);
  const count = (pattern: RegExp) => sentences.filter((sentence) => pattern.test(sentence)).length;
  return {
    parts: full || Math.min(1, chunks.length),
    words: texts.reduce((sum, text) => sum + (text.match(/\S+/g)?.length ?? 0), 0),
    terms: count(TERM),
    facts: count(FACT),
    reasons: count(REASON),
  };
}
