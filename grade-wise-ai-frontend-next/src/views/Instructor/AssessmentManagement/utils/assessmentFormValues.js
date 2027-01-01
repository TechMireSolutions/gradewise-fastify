import { getDefaultMarking, toFormMarking, toPayloadMarking } from "./blockMarking.js";
import { applyMarkingSet, getMarkingKey } from "./markingSets.js";
import { getTypeMeta } from "./questionBlockTypes.js";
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
  const type = raw.questionType || raw.question_type || "multiple_choice";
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
    numOptions:
      raw.numOptions !== undefined
        ? raw.numOptions
        : raw.num_options !== undefined
          ? Number(raw.num_options) || meta.numOptions
          : meta.numOptions,
    leftCount:
      raw.leftCount !== undefined
        ? raw.leftCount
        : raw.num_first_side !== undefined
          ? Number(raw.num_first_side) || meta.leftCount
          : meta.leftCount,
    rightCount:
      raw.rightCount !== undefined
        ? raw.rightCount
        : raw.num_second_side !== undefined
          ? Number(raw.num_second_side) || meta.rightCount
          : meta.rightCount,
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
    pageFrom: raw.pageFrom ?? raw.page_from ?? "",
    pageTo: raw.pageTo ?? raw.page_to ?? "",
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

function changeField(block, field, value) {
  if (field === "questionType") {
    const usesDefaultDuration =
      Number(block.durationPerQuestion) === getTypeMeta(block.questionType).defaultDuration;
    return {
      ...block,
      questionType: value,
      marking: value === block.questionType ? block.marking : getDefaultMarking(value),
      durationPerQuestion: usesDefaultDuration
        ? getTypeMeta(value).defaultDuration
        : block.durationPerQuestion,
    };
  }
  // Matching blocks always have as many right items as left items.
  if (field === "leftCount") return { ...block, leftCount: value, rightCount: value };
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
  switch (field) {
    case "questionCount":
      return { ...block, questionCount: settleNumber(block.questionCount, meta.defaultCount) };
    case "durationPerQuestion":
      return { ...block, durationPerQuestion: settleNumber(block.durationPerQuestion, meta.defaultDuration) };
    case "numOptions":
      return { ...block, numOptions: settleNumber(block.numOptions, meta.numOptions) };
    case "leftCount": {
      const pairs = settleNumber(block.leftCount, meta.leftCount);
      return { ...block, leftCount: pairs, rightCount: pairs };
    }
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
  const pairs = settleNumber(block.leftCount ?? block.rightCount, meta.leftCount);
  return {
    ...(typeof block.id === "number" && { id: block.id }),
    questionType: block.questionType,
    questionCount: settleNumber(block.questionCount, meta.defaultCount),
    durationPerQuestion: settleNumber(block.durationPerQuestion, meta.defaultDuration),
    ...(block.questionType === "multiple_choice" && { numOptions: settleNumber(block.numOptions, meta.numOptions) }),
    ...(block.questionType === "matching" && { leftCount: pairs, rightCount: pairs }),
    positiveMarks: settlePositiveMarks(block.positiveMarks, meta),
    negativeMarks: settleNegativeMarks(block.negativeMarks),
    marking: toPayloadMarking(block.marking),
    markingSetId: block.markingSetId ?? null,
    instructions: block.instructions?.trim() || null,
    difficulty: block.difficulty || null,
    pageFrom: settlePage(block.pageFrom) || null,
    pageTo: settlePage(block.pageTo) || null,
  };
}
