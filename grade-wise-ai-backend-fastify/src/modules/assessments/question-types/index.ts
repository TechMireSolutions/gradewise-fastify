/**
 * The question types, in the order that papers and settings list them. To add one: its name in
 * `questionTypeEnum`, its definition here, and its counterpart in the frontend's `config/questionTypes`.
 * Both apps are tested with `question-types.cases.json`, so that they cannot drift apart.
 */
import type { questionTypeEnum } from "../../../db/schema.js";
import { categorizing } from "./categorizing.js";
import { fillInTheBlank } from "./fill-in-the-blank.js";
import { longAnswer } from "./long-answer.js";
import { matching } from "./matching.js";
import { multipleChoice } from "./multiple-choice.js";
import { multipleSelect } from "./multiple-select.js";
import { numerical } from "./numerical.js";
import { ordering } from "./ordering.js";
import { shortAnswer } from "./short-answer.js";
import { trueFalse } from "./true-false.js";
import type { QuestionBlockLike, QuestionTypeDefinition } from "./types.js";

export type QuestionType = (typeof questionTypeEnum.enumValues)[number];

export const QUESTION_TYPES = {
  multiple_choice: multipleChoice,
  multiple_select: multipleSelect,
  true_false: trueFalse,
  fill_in_the_blank: fillInTheBlank,
  numerical,
  short_answer: shortAnswer,
  long_answer: longAnswer,
  matching,
  ordering,
  categorizing,
} as const satisfies Record<QuestionType, QuestionTypeDefinition>;

export const QUESTION_TYPE_NAMES = Object.keys(QUESTION_TYPES) as QuestionType[];

export const isKnownQuestionType = (type: string): type is QuestionType => Object.hasOwn(QUESTION_TYPES, type);

/** Undefined for a name that is not a type, as papers written by hand may have. */
export const findQuestionType = (type: string): QuestionTypeDefinition | undefined =>
  isKnownQuestionType(type) ? QUESTION_TYPES[type] : undefined;

const MAX_SECONDS = 600;
export const maxSecondsOf = (type: string): number => findQuestionType(type)?.maxSeconds ?? MAX_SECONDS;

/** How many words of an answer to a question of this block are marked, or null without a limit. */
export const wordLimitOf = ({ questionType, settings }: Pick<QuestionBlockLike, "questionType" | "settings">): number | null =>
  findQuestionType(questionType)?.wordLimit?.(settings) ?? null;
