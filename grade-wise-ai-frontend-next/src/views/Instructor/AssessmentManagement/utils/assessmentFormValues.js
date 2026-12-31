import { ASSESSMENT_LIMITS } from "../../../../config/assessmentRules.js";
import { QUESTION_TYPE_META, createUniqueId } from "./assessmentBuilderUtils.js";

/** How the assessment form's raw field values are read, corrected and sent. No React here. */

const LIMITS = ASSESSMENT_LIMITS;
const getTypeMeta = (type) => QUESTION_TYPE_META[type] || QUESTION_TYPE_META.multiple_choice;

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
  return {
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
    instructions: raw.instructions ?? "",
    difficulty: raw.difficulty ?? "",
    pageFrom: raw.pageFrom ?? raw.page_from ?? "",
    pageTo: raw.pageTo ?? raw.page_to ?? "",
  };
}

export function clampInteger(raw, min, max, fallback) {
  const parsed = Number.parseInt(String(raw ?? ""), 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

const settleCount = (value, meta) =>
  clampInteger(value, LIMITS.MIN_QUESTIONS, LIMITS.MAX_QUESTIONS, meta.defaultCount);
const settleDuration = (value, meta) =>
  clampInteger(value, LIMITS.MIN_DURATION, LIMITS.MAX_DURATION, meta.defaultDuration);
const settleOptions = (value, meta) =>
  clampInteger(value, LIMITS.MIN_OPTIONS, LIMITS.MAX_OPTIONS, meta.numOptions);
const settlePairs = (value, meta) =>
  clampInteger(value, LIMITS.MIN_PAIRS, LIMITS.MAX_PAIRS, meta.leftCount);

/** Marks for a correct answer: the type's default when blank, zero or unreadable. */
const settlePositiveMarks = (value, meta) =>
  Math.min(LIMITS.MAX_MARKS, Math.abs(Number(value)) || meta.defaultPositiveMarks);

/** Marks for a wrong answer: never above zero, and zero when blank or unreadable. */
const settleNegativeMarks = (value) => -Math.abs(Number(value)) || 0;

/** A page number, or blank for no limit. */
const settlePage = (value) => (value ? clampInteger(value, 1, LIMITS.MAX_PAGE, "") : "");

/** The block after typing `value` into one of its fields. */
export function changeBlockField(block, field, value) {
  if (field === "questionType") {
    const usesDefaultDuration =
      Number(block.durationPerQuestion) === getTypeMeta(block.questionType).defaultDuration;
    return {
      ...block,
      questionType: value,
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

/** The block after leaving one of its fields: the value is brought within its limits. */
export function settleBlockField(block, field) {
  const meta = getTypeMeta(block.questionType);
  switch (field) {
    case "questionCount":
      return { ...block, questionCount: settleCount(block.questionCount, meta) };
    case "durationPerQuestion":
      return { ...block, durationPerQuestion: settleDuration(block.durationPerQuestion, meta) };
    case "numOptions":
      return { ...block, numOptions: settleOptions(block.numOptions, meta) };
    case "leftCount": {
      const pairs = settlePairs(block.leftCount, meta);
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

/** The block as the API expects it. */
export function toBlockPayload(block) {
  const meta = getTypeMeta(block.questionType);
  const isMatching = block.questionType === "matching";
  const pairs = settlePairs(block.leftCount ?? block.rightCount, meta);
  return {
    questionType: block.questionType,
    questionCount: settleCount(block.questionCount, meta),
    durationPerQuestion: settleDuration(block.durationPerQuestion, meta),
    numOptions: block.questionType === "multiple_choice" ? settleOptions(block.numOptions, meta) : 4,
    leftCount: isMatching ? pairs : 3,
    rightCount: isMatching ? pairs : 4,
    positiveMarks: settlePositiveMarks(block.positiveMarks, meta),
    negativeMarks: settleNegativeMarks(block.negativeMarks),
    instructions: block.instructions?.trim() || null,
    difficulty: block.difficulty || null,
    pageFrom: settlePage(block.pageFrom) || null,
    pageTo: settlePage(block.pageTo) || null,
  };
}
