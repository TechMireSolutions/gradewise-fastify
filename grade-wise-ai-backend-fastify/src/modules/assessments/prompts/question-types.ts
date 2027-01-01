/** What the AI is told about each question type: how many of what, the rules, and the reply fields. */
import { LANGUAGE_NAMES, type LanguageCode } from "../../../constants/languages.js";
import { QUESTION_BLOCK_DEFAULTS } from "../../../constants/question-blocks.js";
import type { BlockMarking } from "../../../db/schema.js";
import { getCriteria } from "../marking.js";
import {
  COMBINED_ORDER,
  trueFalseOptions,
  type PromptLanguage,
} from "./exam-languages.js";

export interface QuestionBlockLike {
  id?: number | null;
  questionType: string;
  questionCount: number;
  durationPerQuestion?: number | null;
  numOptions?: number | null;
  leftCount?: number | null;
  rightCount?: number | null;
  positiveMarks?: string | number | null;
  negativeMarks?: string | number | null;
  instructions?: string | null;
  marking?: BlockMarking | null;
  difficulty?: string | null;
  pageFrom?: number | null;
  pageTo?: number | null;
}

type Fields = Record<string, unknown>;
/** Writes one example text, in the language it is for. */
type Example = (what: string) => string;

interface QuestionType {
  /** What the list of questions says, such as "exactly 4 options". */
  size?: (block: QuestionBlockLike) => string;
  /** What `question_text` holds, when it is not simply a question. */
  text?: string;
  rule: string;
  /** The fields after `question_text`. */
  fields: (block: QuestionBlockLike, write: Example, language: PromptLanguage) => Fields;
}

export const optionCount = (block: QuestionBlockLike): number => block.numOptions ?? QUESTION_BLOCK_DEFAULTS.numOptions;
/** Both columns are equally long, because each left item has exactly one match. */
export const pairCount = (block: QuestionBlockLike): number => Math.max(2, block.leftCount ?? block.rightCount ?? 4);

const list = (count: number, write: (n: number) => string): string[] =>
  Array.from({ length: count }, (_, i) => write(i + 1));
/** Before the answer on purpose: working it out first makes the answer more often right. */
const REASON = { reason: "<why this answer is right, in English>" };

const QUESTION_TYPES: Record<string, QuestionType> = {
  multiple_choice: {
    size: (block) => `exactly ${optionCount(block)} options`,
    rule: 'Exactly one option is correct; an expert would call every other one wrong. Wrong options are believable mistakes on the same topic, alike in length and form. All options differ, without letters or numbers in front, and never "all of the above", "none of the above" or "both A and B". "correct_answer" repeats the correct option exactly.',
    fields: (block, write) => ({
      options: list(optionCount(block), (n) => write(`option ${n}`)),
      ...REASON,
      correct_answer: write("the correct option"),
    }),
  },
  true_false: {
    text: "statement",
    rule: "A statement, not a question, that is clearly true or clearly false, never a matter of opinion. Mix true and false ones.",
    fields: (_block, _write, language) => ({
      ...REASON,
      correct_answer: `<${trueFalseOptions(language).map((word) => `"${word}"`).join(" or ")}>`,
    }),
  },
  matching: {
    text: "what to match",
    size: (block) => `exactly ${pairCount(block)} pairs`,
    rule: 'right_items[i] is the match for left_items[i], and fits no other item.',
    fields: (block, write) => ({
      left_items: list(pairCount(block), (n) => write(`item ${n}`)),
      right_items: list(pairCount(block), (n) => write(`match for item ${n}`)),
    }),
  },
  short_answer: {
    rule: 'Answered in 1 to 3 sentences. "correct_answer" is a complete model answer. "rubric_points" are 2 to 5 separate things to look for, each with its marks, which add up to the marks of the question. Where "Marked on" is given, they are only the facts to look for, without marks.',
    fields: (block, write) => ({
      correct_answer: write("model answer of 1 to 3 sentences"),
      rubric_points: [...["first", "second"].map((nth) => write(`${nth} ${getCriteria(block).length > 0 ? "fact to look for" : "thing to look for (marks)"}`))],
    }),
  },
  fill_in_the_blank: {
    text: "sentence with _______",
    rule: 'One blank, marked _______. Only one word or short phrase fits it, and the sentence does not give it away. "correct_answer" is only that word or phrase.',
    fields: (_block, write) => ({ ...REASON, correct_answer: write("the missing word or phrase") }),
  },
};

export const isKnownQuestionType = (type: string): boolean => Object.hasOwn(QUESTION_TYPES, type);

const getType = (type: string): QuestionType =>
  (isKnownQuestionType(type) && QUESTION_TYPES[type]) || (QUESTION_TYPES["multiple_choice"] as QuestionType);

export const describeQuestionType = (block: QuestionBlockLike): string =>
  [block.questionType, getType(block.questionType).size?.(block)].filter(Boolean).join(", ");

export const questionTypeRule = (type: string): string => `${type}: ${getType(type).rule}`;

/** One question of the example reply. Models copy it, so it shows this block's own type and size. */
export function exampleQuestion(id: string, block: QuestionBlockLike, language: PromptLanguage): Fields {
  const { fields, text = "question" } = getType(block.questionType);
  if (language !== "all") {
    const write: Example = (what) => `<${what}>`;
    return { id, question_text: write(text), ...fields(block, write, language) };
  }
  // The app builds the combined text from the translations, so nothing is written twice.
  const write = (code: LanguageCode): Example => (what) => `<${what} in ${LANGUAGE_NAMES[code]}>`;
  const translations = COMBINED_ORDER.map((code) => {
    const { reason: _reason, ...own } = fields(block, write(code), code);
    return [code, { question_text: write(code)(text), ...own }] as const;
  });
  return {
    id,
    ...("reason" in fields(block, write("en"), "en") && REASON),
    translations: Object.fromEntries(translations),
  };
}
