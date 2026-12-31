/** What the AI is told about each question type: how many of what, the rules, and the reply fields. */
import { LANGUAGE_NAMES, type LanguageCode } from "../../../constants/languages.js";
import { QUESTION_BLOCK_DEFAULTS } from "../../../constants/question-blocks.js";
import {
  COMBINED_ORDER,
  combineInline,
  combineLines,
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
  /** The fields after `question_text`. `inline` is for short texts such as options. */
  fields: (block: QuestionBlockLike, inline: Example, language: PromptLanguage) => Fields;
}

export const optionCount = (block: QuestionBlockLike): number => block.numOptions ?? QUESTION_BLOCK_DEFAULTS.numOptions;
/** Both columns are equally long, because each left item has exactly one match. */
export const pairCount = (block: QuestionBlockLike): number => Math.max(2, block.leftCount ?? block.rightCount ?? 4);

const list = (count: number, write: (n: number) => string): string[] =>
  Array.from({ length: count }, (_, i) => write(i + 1));
/** Before the answer on purpose: working it out first makes the answer more often right. */
const REASON = { reason: "<one short sentence: why this answer is right>" };

const QUESTION_TYPES: Record<string, QuestionType> = {
  multiple_choice: {
    size: (block) => `exactly ${optionCount(block)} options`,
    rule: 'Exactly one option is correct, and an expert would call every other option wrong. Wrong options are believable mistakes on the same topic, with a similar length and form. Options are all different, have no letters or numbers in front, and never say "all of the above", "none of the above" or "both A and B". "correct_answer" repeats the correct option exactly.',
    fields: (block, inline) => ({
      options: list(optionCount(block), (n) => inline(`option ${n}`)),
      ...REASON,
      correct_answer: inline("the correct option"),
    }),
  },
  true_false: {
    text: "statement",
    rule: "Write a statement, not a question. It is clearly true or clearly false, never partly true or a matter of opinion. Mix true and false statements.",
    fields: (_block, _inline, language) => ({
      ...REASON,
      correct_answer: `<${trueFalseOptions(language).map((word) => `"${word}"`).join(" or ")}>`,
    }),
  },
  matching: {
    text: "what to match",
    size: (block) => `exactly ${pairCount(block)} pairs`,
    rule: '"question_text" says what to match. "left_items" and "right_items" have the same length, and right_items[i] is the match for left_items[i]. Each item matches only one item on the other side.',
    fields: (block, inline) => ({
      left_items: list(pairCount(block), (n) => inline(`item ${n}`)),
      right_items: list(pairCount(block), (n) => inline(`match for item ${n}`)),
    }),
  },
  short_answer: {
    rule: 'It can be answered in 1 to 3 sentences. "correct_answer" is a complete model answer. "rubric_points" are 2 to 5 separate things to look for, each with its marks, and together they add up to the marks of the question.',
    fields: (_block, inline) => ({
      correct_answer: inline("model answer of 1 to 3 sentences"),
      rubric_points: [inline("first thing to look for (marks)"), inline("second thing to look for (marks)")],
    }),
  },
  fill_in_the_blank: {
    text: "sentence with _______",
    rule: 'Mark the one blank in "question_text" with _______. Only one word or short phrase fits it, and the rest of the sentence does not give it away. "correct_answer" is only that word or phrase.',
    fields: (_block, inline) => ({ ...REASON, correct_answer: inline("the missing word or phrase") }),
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
  const head = { id, question_type: block.questionType };
  if (language !== "all") {
    const write: Example = (what) => `<${what}>`;
    return { ...head, question_text: write(text), ...fields(block, write, language) };
  }
  const inLanguage = (code: LanguageCode): Example => (what) => `<${what} in ${LANGUAGE_NAMES[code]}>`;
  return {
    ...head,
    question_text: combineLines((code) => inLanguage(code)(text)),
    ...fields(block, (what) => combineInline((code) => inLanguage(code)(what)), language),
    translations: Object.fromEntries(
      COMBINED_ORDER.map((code) => {
        const { reason: _reason, rubric_points: _rubric, ...own } = fields(block, inLanguage(code), code);
        return [code, { question_text: inLanguage(code)(text), ...own }];
      })
    ),
  };
}
