import { DEFAULT_QUESTION_TYPE, QUESTION_TYPES, getDefaultSettings, toSizeFields } from "../../../../config/questionTypes/index.js";
import { getLoadedSettings } from "../../../../lib/publicSettings.js";
import { getPenalty } from "../../../../utils/markingRules.js";
import { getDefaultMarking } from "./blockMarking.js";
import { createUniqueId } from "./uniqueId.js";

/** The question types as the form offers them: `[{ value, label, ... }]`. */
export const QUESTION_TYPE_LIST = Object.entries(QUESTION_TYPES).map(([value, definition]) => ({ value, ...definition }));

/** Every block has the sizes of all types, so that one is still there after changing the type and back. */
const DEFAULT_SIZES = Object.assign({}, ...QUESTION_TYPE_LIST.map(({ size }) => size && toSizeFields(size, size.default)));

/** The size that a field of a block belongs to, or undefined for any other field. */
export const findSizeByField = (field) => QUESTION_TYPE_LIST.find(({ size }) => size && field in size.fields)?.size;

/** Each size field's name in the API, with what it starts with. */
export const SIZE_FIELDS = QUESTION_TYPE_LIST.flatMap(({ size }) =>
  Object.entries(size?.fields ?? {}).map(([field, apiField]) => ({ field, apiField, fallback: size.default }))
);

export const DURATION_PRESETS = [
  { seconds: 30, label: "30s" },
  { seconds: 45, label: "45s" },
  { seconds: 60, label: "1m" },
  { seconds: 90, label: "1.5m" },
  { seconds: 120, label: "2m" },
  { seconds: 180, label: "3m" },
  { seconds: 300, label: "5m" },
];

/** A type with what a new block of it starts with. Only answers that the app marks itself can cost marks. */
export function getTypeMeta(type) {
  const value = Object.hasOwn(QUESTION_TYPES, type) ? type : DEFAULT_QUESTION_TYPE;
  const definition = QUESTION_TYPES[value];
  const { exams } = getLoadedSettings();
  return {
    ...definition,
    value,
    defaultCount: definition.defaults.count,
    defaultDuration: exams[`${definition.settingsName}Seconds`],
    defaultPositiveMarks: exams[`${definition.settingsName}Marks`],
    defaultNegativeMarks: -getPenalty({ questionType: value, negativeMarks: exams.wrongAnswerMarks }) || 0,
  };
}

/** Builds a new question block populated with recommended defaults for its type. */
export function createBlockForType(type = DEFAULT_QUESTION_TYPE) {
  const meta = getTypeMeta(type);
  return {
    id: createUniqueId("block"),
    questionType: meta.value,
    questionCount: meta.defaultCount,
    durationPerQuestion: meta.defaultDuration,
    ...DEFAULT_SIZES,
    settings: getDefaultSettings(meta.value),
    positiveMarks: meta.defaultPositiveMarks,
    negativeMarks: meta.defaultNegativeMarks,
    marking: getDefaultMarking(meta.value),
    markingSetId: null,
    instructions: "",
    difficulty: "",
    thinkingLevel: "",
    pageFrom: "",
    pageTo: "",
  };
}
