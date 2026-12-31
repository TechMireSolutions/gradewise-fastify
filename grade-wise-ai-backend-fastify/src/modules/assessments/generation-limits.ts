/** How many questions fit in one AI reply, so that long exams are not cut off. */
import { normalizeLang } from "./prompt-languages.js";

export const MAX_REPLY_TOKENS = 8_192;

/** AI calls made at the same time for one exam. */
export const GENERATION_CONCURRENCY = 4;

/** Room left for formatting and for models that think before they answer. */
const RESERVED_TOKENS = 2_000;

/** Generous averages: right-to-left scripts take more tokens, and "all" writes four languages. */
export function tokensPerQuestion(language: string): number {
  const lang = normalizeLang(language);
  if (lang === "all") return 1_200;
  return lang === "en" ? 250 : 600;
}

export function questionsPerReply(language: string): number {
  return Math.floor((MAX_REPLY_TOKENS - RESERVED_TOKENS) / tokensPerQuestion(language));
}
