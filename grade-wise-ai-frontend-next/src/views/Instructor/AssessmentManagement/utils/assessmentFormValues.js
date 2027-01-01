import { getDefaultMarking, toFormMarking, toPayloadMarking } from "./blockMarking.js";
import { applyMarkingSet, getMarkingKey } from "./markingSets.js";
import {
  DEFAULT_QUESTION_TYPE,
  getDefaultSettings,
  getFixedSize,
  getMaxSeconds,
  getNumberSettings,
  getSettingNumber,
  getSize,
  toPayloadSettings,
  toSizeFields,
} from "../../../../config/questionTypes/index.js";
import { SIZE_FIELDS, findSizeByField, getDefaultSizes, getTypeMeta } from "./questionBlockTypes.js";
import { createUniqueId } from "./uniqueId.js";

/** How the raw values of a block or link are read, corrected and sent. No React here. */

function formatNegativeMarksInput(value) {
  if (value === "" || value === null || value === undefined) {
    return "";
  }
  let str = String(value).trim();
  str = str.replace(/[^0-9.-]/g, "");
  if (str === "") return "";
  if (str === "-") return "-";

  str = str.replace(/-/g, "");
  if (str === ".") return "-0.";

  const parts = str.split(".");
  if (parts.length > 2) {
    str = parts[0] + "." + parts.slice(1).join("");
  }

  return `-${str}`;
}

export function makeLinkEntry(url = "") {
  return { id: createUniqueId("link"), url: String(url ?? "") };
}

/** A form block from a saved draft, a preset (camelCase) or the API (snake_case). */
export function makeBlockEntry(raw = {}) {
  const type = raw.questionType || raw.question_type || DEFAULT_QUESTION_TYPE;
  const meta = getTypeMeta(type);
  const block = {
    id: raw.id || createUniqueId("block"),
    questionType: meta.value,
    questionCount:
      raw.questionCount !== undefined
        ? raw.questionCount
        : raw.question_count !== undefined
          ? Number(raw.question_count) || meta.defaultCount
          : meta.defaultCount,
    durationPerQuestion:
      raw.durationPerQuestion !== undefined
        ? raw.durationPerQuestion
        : raw.duration_per_question !== undefined
          ? Number(raw.duration_per_question) || meta.defaultDuration
          : meta.defaultDuration,
    ...Object.fromEntries(
      SIZE_FIELDS.map(([field, apiField]) => [
        field,
        raw[field] !== undefined ? raw[field] : Number(raw[apiField]) || getDefaultSizes(meta)[field],
      ])
    ),
    // As with the marking below: null is a plain block, and nothing at all starts like a new one.
    settings: raw.settings === undefined ? getDefaultSettings(meta.value) : (raw.settings ?? {}),
    positiveMarks:
      raw.positive_marks !== undefined && raw.positive_marks !== null
        ? Number(raw.positive_marks)
        : raw.positiveMarks ?? meta.defaultPositiveMarks,
    negativeMarks:
      raw.negative_marks !== undefined && raw.negative_marks !== null
        ? Number(raw.negative_marks) === 0
          ? 0
          : -Math.abs(Number(raw.negative_marks))
        : raw.negativeMarks ?? meta.defaultNegativeMarks,
    // The API sends null for a block without rules. Presets and older templates say nothing, and start like new blocks.
    marking: raw.marking === undefined ? getDefaultMarking(meta.value) : toFormMarking(raw.marking),
    markingSetId: raw.markingSetId ?? raw.marking_set_id ?? null,
    instructions: raw.instructions ?? "",
    difficulty: raw.difficulty ?? "",
    thinkingLevel: raw.thinkingLevel ?? raw.thinking_level ?? "",
    pageFrom: raw.pageFrom ?? raw.page_from ?? "",
    pageTo: raw.pageTo ?? raw.page_to ?? "",
    passage: null,
  };
  // What is saved now, which may stay even where an institute has fixed its rules since.
  return typeof raw.id === "number" ? { ...block, savedMarking: getMarkingKey(block) } : block;
}

/** The number that was typed, or `fallback` when blank. One outside the limits stays, with an error to explain it. */
export function settleNumber(raw, fallback) {
  const isBlank = raw === null || raw === undefined || String(raw).trim() === "" || Number.isNaN(Number(raw));
  return isBlank ? fallback : Number(raw);
}

/** Marks for a correct answer: the type's default when blank or unreadable. */
const settlePositiveMarks = (value, meta) => Math.abs(settleNumber(value, meta.defaultPositiveMarks));

/** Marks for a wrong answer: never above zero, and zero when blank or unreadable. */
const settleNegativeMarks = (value) => -Math.abs(Number(value)) || 0;

/** A page number, or blank for no limit. */
const settlePage = (value) => settleNumber(value, "");

/** The block after typing `value` into one of its fields. */
export function changeBlockField(block, field, value) {
  // `value` is the set to take the marking from, or null to go on with rules of its own.
  if (field === "markingSet") return value ? applyMarkingSet(block, value) : { ...block, markingSetId: null };
  const changed = changeField(block, field, value);
  const isMarking = ["questionType", "positiveMarks", "negativeMarks", "marking"].includes(field);
  return isMarking ? { ...changed, markingSetId: null } : changed;
}

/** The size for another type that counts the same thing, such as options, but needs more of them. */
function fitSize(size, block) {
  const count = size && getSize(size, block);
  return count && Number(count) < size.min ? toSizeFields(size, size.default) : {};
}

/** Five questions of a minute and a mark each say nothing about an essay, so these start again. */
const getUsualAmounts = (meta) => ({
  questionCount: meta.defaultCount,
  durationPerQuestion: meta.defaultDuration,
  positiveMarks: meta.defaultPositiveMarks,
  negativeMarks: meta.defaultNegativeMarks,
});

function changeField(block, field, value) {
  if (field === "questionType") {
    const usesDefaultDuration =
      Number(block.durationPerQuestion) === getTypeMeta(block.questionType).defaultDuration;
    return {
      ...block,
      ...fitSize(getTypeMeta(value).size, block),
      questionType: value,
      marking: value === block.questionType ? block.marking : getDefaultMarking(value),
      settings: value === block.questionType ? block.settings : getDefaultSettings(value),
      durationPerQuestion: usesDefaultDuration
        ? getTypeMeta(value).defaultDuration
        : block.durationPerQuestion,
      ...(getMaxSeconds(value) !== getMaxSeconds(block.questionType) && getUsualAmounts(getTypeMeta(value))),
    };
  }
  const size = findSizeByField(field);
  if (size) return { ...block, ...toSizeFields(size, value) };
  if (field === "positiveMarks") {
    if (value === "" || value === null) return { ...block, positiveMarks: "" };
    const isReadable = value === "-" || !Number.isNaN(Number(value));
    return { ...block, positiveMarks: isReadable ? value : block.positiveMarks };
  }
  if (field === "negativeMarks") return { ...block, negativeMarks: formatNegativeMarksInput(value) };
  return { ...block, [field]: value };
}

/** The block after leaving one of its fields: a blank one gets its usual value. */
export function settleBlockField(block, field) {
  const meta = getTypeMeta(block.questionType);
  const size = findSizeByField(field);
  if (size) return { ...block, ...toSizeFields(size, settleNumber(block[field], getDefaultSizes(meta)[field])) };
  const setting = getNumberSettings(block.questionType).find(({ name }) => name === field);
  if (setting) return { ...block, settings: { ...block.settings, [field]: getSettingNumber(setting, block.settings) } };
  switch (field) {
    case "questionCount":
      return { ...block, questionCount: settleNumber(block.questionCount, meta.defaultCount) };
    case "durationPerQuestion":
      return { ...block, durationPerQuestion: settleNumber(block.durationPerQuestion, meta.defaultDuration) };
    case "positiveMarks":
      return { ...block, positiveMarks: settlePositiveMarks(block.positiveMarks, meta) };
    case "negativeMarks":
      return { ...block, negativeMarks: settleNegativeMarks(block.negativeMarks) };
    case "pageFrom":
    case "pageTo":
      return { ...block, [field]: settlePage(block[field]) };
    default:
      return block;
  }
}

/** The block as the API expects it. A saved block keeps its id, so that editing does not replace it. */
export function toBlockPayload(block) {
  const meta = getTypeMeta(block.questionType);
  const getCount = () => getFixedSize(block)?.count ?? settleNumber(getSize(meta.size, block), meta.size.default);
  return {
    ...(typeof block.id === "number" && { id: block.id }),
    questionType: block.questionType,
    questionCount: settleNumber(block.questionCount, meta.defaultCount),
    durationPerQuestion: settleNumber(block.durationPerQuestion, meta.defaultDuration),
    ...(meta.size && toSizeFields(meta.size, getCount())),
    settings: toPayloadSettings(block),
    positiveMarks: settlePositiveMarks(block.positiveMarks, meta),
    negativeMarks: settleNegativeMarks(block.negativeMarks),
    marking: toPayloadMarking(block.marking),
    markingSetId: block.markingSetId ?? null,
    instructions: block.instructions?.trim() || null,
    difficulty: block.difficulty || null,
    thinkingLevel: block.thinkingLevel || null,
    pageFrom: settlePage(block.pageFrom) || null,
    pageTo: settlePage(block.pageTo) || null,
  };
}
