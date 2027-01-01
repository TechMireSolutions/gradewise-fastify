/** What the app checks and corrects in the AI's questions, because a prompt cannot guarantee it. */
import { isRecord } from "../../ai/parse-json.js";
import { seededRandom } from "../../utils/shuffle.js";
import { toQuestionContent } from "../student-assessments/question-content.js";
import { COMBINED_ORDER, LANGUAGE_GUIDES, type PromptLanguage } from "./prompts/exam-languages.js";
import type { QuestionRequest } from "./prompts/question-prompt.js";
import { findQuestionType, isKnownQuestionType } from "./question-types/index.js";
import type { QuestionBlockLike } from "./question-types/types.js";
import { rawCorrectAnswer, rawQuestionId, rawQuestionText, type RawQuestion } from "./raw-question.js";
import { asTexts } from "./text-compare.js";

const textOf = (question: RawQuestion): string => String(rawQuestionText(question) ?? "").trim();

/** The type an AI question says it has, or null when it does not say. */
function statedType(question: RawQuestion): string | null {
  const type = String(question["question_type"] ?? question["questionType"] ?? "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return isKnownQuestionType(type) ? type : null;
}

/**
 * Finds the reply to each request by its number. Replies without a usable
 * number go to the next request of their type, so that one skipped question
 * does not shift the rest.
 */
export function matchReplies(replies: RawQuestion[], requests: readonly QuestionRequest[]): Array<RawQuestion | null> {
  const fits = (reply: RawQuestion, { block }: QuestionRequest) => [block.questionType, null].includes(statedType(reply));
  const wanted = new Set(requests.map(({ index }) => index));
  const numbered = new Map<number, RawQuestion>();
  const unnumbered: RawQuestion[] = [];
  for (const reply of replies) {
    const index = Number(/\d+/.exec(String(rawQuestionId(reply) ?? ""))?.[0]) - 1;
    if (!wanted.has(index)) unnumbered.push(reply);
    else if (!numbered.has(index)) numbered.set(index, reply);
  }
  return requests.map((request) => {
    const own = numbered.get(request.index);
    if (own) return fits(own, request) ? own : null;
    const next = unnumbered.findIndex((reply) => fits(reply, request));
    return next < 0 ? null : (unnumbered.splice(next, 1)[0] ?? null);
  });
}

/** The question with the parts that the app writes itself, such as choices that are always the same. */
export function completeQuestion(
  question: RawQuestion,
  block: QuestionBlockLike,
  language: PromptLanguage,
  random: () => number = Math.random
): RawQuestion {
  const complete = findQuestionType(block.questionType)?.complete;
  if (!complete) return question;
  // The same numbers for each language, so that their choices stay in step.
  const seed = String(random());
  if (language !== "all") return complete(question, block, language, seededRandom(seed));

  const { translations, id: _id, reason: _reason, ...shared } = question;
  if (!isRecord(translations)) return question;
  return {
    ...question,
    translations: Object.fromEntries(
      COMBINED_ORDER.map((code) => {
        const own = translations[code];
        return [code, isRecord(own) ? complete({ ...shared, ...own }, block, code, seededRandom(seed)) : own];
      })
    ),
  };
}

/** Whether the question can be shown and graded at all. */
export function isUsable(question: RawQuestion, questionType: string, language: PromptLanguage): boolean {
  // All four languages are for reading and printing only, so its answers need not be gradable.
  if (language === "all") return Boolean(textOf(question)) && question["is_placeholder"] !== true;
  return toQuestionContent(question, questionType) !== null;
}

/** Letters in words of three or more, so that formulas such as "x + ab" do not count. */
const countLetters = (text: string, words: RegExp): number => (text.match(words) ?? []).join("").length;

/** How much of a text is in the script of the language, from 0 to 1. A text without words counts as 1. */
function scriptShare(text: string, language: keyof typeof LANGUAGE_GUIDES): number {
  const latin = countLetters(text, /\p{Script=Latin}{3,}/gu);
  const arabic = countLetters(text, /\p{Script=Arabic}{3,}/gu);
  const own = LANGUAGE_GUIDES[language].script === "Latin" ? latin : arabic;
  return latin + arabic === 0 ? 1 : own / (latin + arabic);
}

/** Below this share the text is in another language, not just full of foreign terms. */
const MIN_SCRIPT_SHARE = 0.3;
/** Shorter texts may be a name, a formula or a term. */
const SENTENCE_WORDS = 4;

/** Whether a longer text is in the script of the language, though some terms may not be. */
export const isInScript = (text: string, language: keyof typeof LANGUAGE_GUIDES): boolean => scriptShare(text, language) >= MIN_SCRIPT_SHARE;

function isInLanguage(question: RawQuestion, questionType: string, language: PromptLanguage): boolean {
  if (language === "all") {
    const translations = question["translations"];
    if (!isRecord(translations) || !COMBINED_ORDER.every((code) => isRecord(translations[code]))) return false;
    // Without a clear key, the languages did not agree on the answer.
    return findQuestionType(questionType)?.hasAgreedKey?.(question) ?? true;
  }
  if (!isInScript(textOf(question), language)) return false;
  const answers = [...asTexts(question["options"]), String(rawCorrectAnswer(question) ?? "")];
  return !answers.some((text) => text.trim().split(/\s+/).length >= SENTENCE_WORDS && scriptShare(text, language) === 0);
}

/** Whether the question is also what was asked for. If not, it is worth asking again. */
export const isAsAsked = (question: RawQuestion, block: QuestionBlockLike, language: PromptLanguage): boolean =>
  (findQuestionType(block.questionType)?.hasAskedSize?.(question, block) ?? true) &&
  isInLanguage(question, block.questionType, language);

/** The question as it is kept: without the AI's reasoning, and with its choices in a fair order. */
export function finishQuestion(
  question: RawQuestion,
  questionType: string,
  language: PromptLanguage,
  random: () => number = Math.random
): RawQuestion {
  const { reason: _reason, ...kept } = question;
  return findQuestionType(questionType)?.finish?.(kept, language, random) ?? kept;
}
