/**
 * The question types, in the order that papers and settings list them. To add one: its name in
 * `questionTypeEnum`, its definition here, and its counterpart in the frontend's `config/questionTypes`.
 * Both apps are tested with `question-types.cases.json`, so that they cannot drift apart.
 */
import type { questionTypeEnum } from "../../../db/schema.js";
import { categorizing } from "./categorizing.js";
import { fillInTheBlank } from "./fill-in-the-blank.js";
import { matching } from "./matching.js";
import { multipleChoice } from "./multiple-choice.js";
import { multipleSelect } from "./multiple-select.js";
import { numerical } from "./numerical.js";
import { ordering } from "./ordering.js";
import { shortAnswer } from "./short-answer.js";
import { trueFalse } from "./true-false.js";
import type { QuestionTypeDefinition } from "./types.js";

export type QuestionType = (typeof questionTypeEnum.enumValues)[number];

export const QUESTION_TYPES = {
  multiple_choice: multipleChoice,
  multiple_select: multipleSelect,
  true_false: trueFalse,
  fill_in_the_blank: fillInTheBlank,
  numerical,
  short_answer: shortAnswer,
  matching,
  ordering,
  categorizing,
} as const satisfies Record<QuestionType, QuestionTypeDefinition>;

export const QUESTION_TYPE_NAMES = Object.keys(QUESTION_TYPES) as QuestionType[];

export const isKnownQuestionType = (type: string): type is QuestionType => Object.hasOwn(QUESTION_TYPES, type);

/** Undefined for a name that is not a type, as papers written by hand may have. */
export const findQuestionType = (type: string): QuestionTypeDefinition | undefined =>
  isKnownQuestionType(type) ? QUESTION_TYPES[type] : undefined;
