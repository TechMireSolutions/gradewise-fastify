/** What the app checks and corrects in the AI's questions, because a prompt cannot guarantee it. */
import { reorderOptions, stripOwnLetters } from "../../utils/option-order.js";
import { isRecord } from "../../ai/parse-json.js";
import { resolveChoiceKey, toQuestionContent } from "../student-assessments/question-content.js";
import { COMBINED_ORDER, LANGUAGE_GUIDES, trueFalseOptions, type PromptLanguage } from "./prompts/exam-languages.js";
import type { QuestionRequest } from "./prompts/question-prompt.js";
import { needsExactWord } from "./marking.js";
import { isKnownQuestionType, optionCount, pairCount, type QuestionBlockLike } from "./prompts/question-types.js";
import {
  rawCorrectAnswer,
  rawLeftItems,
  rawQuestionId,
  rawQuestionText,
  rawRightItems,
  type RawQuestion,
} from "./raw-question.js";

const textOf = (question: RawQuestion): string => String(rawQuestionText(question) ?? "").trim();

export const toComparable = (text: unknown): string =>
  String(text ?? "").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();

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

const asTexts = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

function isInLanguage(question: RawQuestion, questionType: string, language: PromptLanguage): boolean {
  if (language === "all") {
    const translations = question["translations"];
    if (!isRecord(translations) || !COMBINED_ORDER.every((code) => isRecord(translations[code]))) return false;
    // Without a clear key, the languages did not agree on the answer.
    return questionType !== "multiple_choice" || resolveChoiceKey(asTexts(question["options"]), rawCorrectAnswer(question)) !== null;
  }
  if (scriptShare(textOf(question), language) < MIN_SCRIPT_SHARE) return false;
  const answers = [...asTexts(question["options"]), String(rawCorrectAnswer(question) ?? "")];
  return !answers.some((text) => text.trim().split(/\s+/).length >= SENTENCE_WORDS && scriptShare(text, language) === 0);
}

function hasAskedSize(question: RawQuestion, block: QuestionBlockLike): boolean {
  if (block.questionType === "multiple_choice") {
    const options = asTexts(question["options"]).map(toComparable);
    // Symbols alone, such as "+" and "-", all look empty when compared.
    const isDifferent = new Set(options).size === options.length || options.includes("");
    return options.length === optionCount(block) && isDifferent;
  }
  if (block.questionType === "matching") {
    return [rawLeftItems(question), rawRightItems(question)].every(
      (items) => new Set(asTexts(items)).size === pairCount(block)
    );
  }
  if (block.questionType === "fill_in_the_blank") {
    const blanks = textOf(question).match(/_{2,}/g)?.length ?? 0;
    // Several blanks have several answers, which only the AI could compare with the key.
    return needsExactWord(block) ? blanks === 1 : blanks > 0;
  }
  return true;
}

/** Whether the question is also what was asked for. If not, it is worth asking again. */
export const isAsAsked = (question: RawQuestion, block: QuestionBlockLike, language: PromptLanguage): boolean =>
  hasAskedSize(question, block) && isInLanguage(question, block.questionType, language);

/** Mixes the choices, since models tend to put the correct one first. */
function mixChoices(question: RawQuestion, random: () => number): RawQuestion {
  const given = question["options"];
  if (!Array.isArray(given) || !given.every((option) => typeof option === "string")) return question;
  const correct = given.findIndex((option) => option.trim() === resolveChoiceKey(given, rawCorrectAnswer(question)));
  const options = stripOwnLetters(given.map((option) => option.trim()));
  if (correct < 0 || new Set(options).size < options.length) return question;

  const order = reorderOptions(options, random).map((option) => options.indexOf(option));
  const inOrder = (list: readonly string[]) => order.map((index) => String(list[index]));
  const { translations } = question;
  return {
    ...question,
    options: inOrder(options),
    correct_answer: options[correct],
    ...(isRecord(translations) && {
      translations: Object.fromEntries(
        Object.entries(translations).map(([code, own]) => {
          const list = isRecord(own) ? stripOwnLetters(asTexts(own["options"])) : [];
          if (!isRecord(own) || list.length !== options.length) return [code, own];
          return [code, { ...own, options: inOrder(list), correct_answer: list[correct] }];
        })
      ),
    }),
  };
}

/** The question as it is kept: without the AI's reasoning, and with its choices in a fair order. */
export function finishQuestion(
  question: RawQuestion,
  questionType: string,
  language: PromptLanguage,
  random: () => number = Math.random
): RawQuestion {
  const { reason: _reason, ...kept } = question;
  if (questionType === "multiple_choice") return mixChoices(kept, random);
  if (questionType === "true_false") return { ...kept, options: trueFalseOptions(language) };
  return kept;
}
