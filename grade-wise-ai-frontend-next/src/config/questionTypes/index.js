import { categorizing } from "./categorizing.js";
import { fillInTheBlank } from "./fillInTheBlank.js";
import { matching } from "./matching.js";
import { multipleChoice } from "./multipleChoice.js";
import { multipleSelect } from "./multipleSelect.js";
import { numerical } from "./numerical.js";
import { ordering } from "./ordering.js";
import { shortAnswer } from "./shortAnswer.js";
import { trueFalse } from "./trueFalse.js";

/**
 * The question types, in the order that forms and settings list them. No React here.
 * The backend has its half in `src/modules/assessments/question-types/`; both are tested with
 * its `question-types.cases.json`.
 *
 * To add one: its definition here, its names in `reportLabels.js` and `paperTranslations.js`, and its
 * component in `SHARED_ANSWERS`, or in `EXAM_ANSWERS` and `PREVIEW_ANSWERS` when the two differ.
 *
 * @typedef {object} QuestionTypeDefinition
 * @property {string} settingsName starts the names of its time and marks in the dashboard
 * @property {string[]} [aliases] other names that stored questions may have
 * @property {{ count: number, seconds: number, marks: number }} defaults of a new block
 * @property {object} [size] the number that a block of this type also asks for. `fields` maps its names in the form to those in the API.
 * @property {{ text: string, className: string }} [info] what the form says instead of asking for a size
 * @property {object} [marking] its one setting, as `{ [setting]: value }`. `choice` is a yes or no, and `summarize` takes the value.
 * @property {object[]} [settings] choices that only this type has, as `{ name, label, default, options }`. The first of
 *   the `options`, each `{ value, label, hint?, note?, fixedSize? }`, is what older blocks without settings have.
 * @property {(rule?: object) => boolean} [isMarkedByAi] such answers never lose marks. `rule` is a block or a question.
 * @property {(rule, penalty: number, text: object) => string[]} [getNotes] what makes an answer right, for students
 * @property {(block: object) => number} [countGuesses] how many answers a guess chooses from
 * @property {"choices" | "checkboxes" | "true_false" | "columns" | "lines" | "gap" | "order" | "groups" | "number"} paper what is printed under the question
 * @property {boolean} [isTypedAnswer] answered in the student's own words
 * @property {boolean} [hasBlanksInText] answered inside the question's text
 * @property {(answer: string) => boolean} [isAnswered] when not every stored text is an answer
 * @property {(answer, options: any[]) => string | null} [toReadable] null when it can be shown as it is
 * @property {(correctAnswer, answer) => { right: number, total: number, wrong?: number } | null} [countRight] the parts of
 *   an answer that are right. `rightParts` has the words for it: `text` on screen, and `label` as its name in reports.
 */

/** @type {Record<string, QuestionTypeDefinition>} */
export const QUESTION_TYPES = {
  multiple_choice: multipleChoice,
  multiple_select: multipleSelect,
  short_answer: shortAnswer,
  true_false: trueFalse,
  fill_in_the_blank: fillInTheBlank,
  matching,
  ordering,
  categorizing,
  numerical,
};

export const QUESTION_TYPE_NAMES = Object.keys(QUESTION_TYPES);

/** What a new block or question is, and what stands in where a stored one names no type. */
export const DEFAULT_QUESTION_TYPE = "multiple_choice";

/** Undefined for a name that is not a type, as old results may have. */
export const findQuestionType = (type) => (Object.hasOwn(QUESTION_TYPES, type) ? QUESTION_TYPES[type] : undefined);

/** `count` as the block fields that hold the size of this type. */
export const toSizeFields = ({ fields }, count) => Object.fromEntries(Object.keys(fields).map((field) => [field, count]));

/** The size that a block has: in its first field, or in the other one in old drafts. */
export const getSize = ({ fields }, block) =>
  Object.keys(fields).map((field) => block[field]).find((value) => value !== null && value !== undefined);

const getSettings = (type) => findQuestionType(type)?.settings ?? [];

/** What a block has chosen for one of its type's settings. */
export const getSettingOption = ({ name, options }, settings) =>
  options.find(({ value }) => value === settings?.[name]) ?? options[0];

/** What a new block starts with. */
export const getDefaultSettings = (type) => Object.fromEntries(getSettings(type).map((setting) => [setting.name, setting.default]));

/** The settings as the API takes them: only what differs from a plain question of the type, or null. */
export function toPayloadSettings({ questionType, settings }) {
  const chosen = getSettings(questionType)
    .map((setting) => [setting.name, getSettingOption(setting, settings).value, setting.options[0].value])
    .filter(([, value, plain]) => value !== plain);
  return chosen.length > 0 ? Object.fromEntries(chosen) : null;
}

/** What makes the questions of a block different from plain ones, in a few words each. */
export const describeSettings = (type, settings) =>
  getSettings(type).map((setting) => getSettingOption(setting, settings).note).filter(Boolean);

/** `{ count, text }` when a setting decides the size, so that the form does not ask for it. */
export const getFixedSize = ({ questionType, settings }) =>
  getSettings(questionType).map((setting) => getSettingOption(setting, settings).fixedSize).find(Boolean);

/** The dashboard's defaults of every type, by the names they are saved under. */
export const QUESTION_TYPE_SETTINGS = Object.fromEntries(
  Object.values(QUESTION_TYPES).flatMap(({ settingsName, defaults }) => [
    [`${settingsName}Seconds`, defaults.seconds],
    [`${settingsName}Marks`, defaults.marks],
  ])
);
