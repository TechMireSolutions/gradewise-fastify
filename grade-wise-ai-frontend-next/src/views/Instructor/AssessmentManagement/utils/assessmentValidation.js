import { ASSESSMENT_LIMITS as LIMITS, hasTwoDecimals } from "../../../../config/assessmentRules.js";
import { findQuestionType, getFixedSize, getMaxSeconds, getNumberSettings, getSize } from "../../../../config/questionTypes/index.js";
import { getMarginError } from "../../../../config/questionTypes/numerical.js";
import { getLinkError } from "../../../../utils/sourceLinks.js";
import { getScheduleErrors } from "./assessmentSchedule.js";
import { getCriteriaError } from "./blockMarking.js";
import { formatDuration } from "../../../../utils/formatDate.js";
import { hasUsableSource } from "./assessmentSummary.js";
import { getPassageErrors, groupBlocks } from "./passages.js";

/** Checks the assessment form. The limits are the backend's. No React here. */

const isBlank = (value) => value === "" || value === null || value === undefined;
const isWholeNumber = (value, min, max) =>
  !isBlank(value) && Number.isInteger(Number(value)) && Number(value) >= min && Number(value) <= max;

/** What is wrong with the marking of a block or a marking set, by the first part of the field's id. */
export function getMarkingErrors(block) {
  const errors = {};
  const marks = isBlank(block.positiveMarks) ? Number.NaN : Math.abs(Number(block.positiveMarks));
  const penalty = Math.abs(Number(String(block.negativeMarks ?? "").replace(/^-?\.?$/, "0")));
  if (!(marks >= LIMITS.MIN_MARKS && marks <= LIMITS.MAX_MARKS)) {
    errors.positiveMarks = `Enter ${LIMITS.MIN_MARKS} to ${LIMITS.MAX_MARKS} marks.`;
  } else if (!hasTwoDecimals(marks)) {
    errors.positiveMarks = "Use at most two decimals.";
  }
  if (!(penalty <= LIMITS.MAX_MARKS)) {
    errors.negativeMarks = `The deduction cannot be more than ${LIMITS.MAX_MARKS}.`;
  } else if (!hasTwoDecimals(penalty)) {
    errors.negativeMarks = "Use at most two decimals.";
  } else if (!errors.positiveMarks && penalty > marks) {
    errors.negativeMarks = "The deduction cannot be more than the marks for a correct answer.";
  }

  const criteriaError = getCriteriaError(block.marking);
  if (criteriaError) errors.criteria = criteriaError;
  const marginError = getMarginError(block.marking?.margin);
  if (marginError) errors.margin = marginError;
  return errors;
}

/** What is wrong with one block, by the first part of the field's id. */
function getBlockErrors(block) {
  const errors = {};
  const checkWhole = (field, value, min, max, message) => {
    if (!isWholeNumber(value, min, max)) errors[field] = message ?? `Enter a whole number from ${min} to ${max}.`;
  };

  checkWhole("questionCount", block.questionCount, LIMITS.MIN_QUESTIONS, LIMITS.MAX_QUESTIONS);
  const maxSeconds = getMaxSeconds(block.questionType);
  checkWhole(
    "duration",
    block.durationPerQuestion,
    LIMITS.MIN_DURATION,
    maxSeconds,
    `Enter ${formatDuration(LIMITS.MIN_DURATION)} to ${formatDuration(maxSeconds)}, in whole seconds.`
  );
  const size = findQuestionType(block.questionType)?.size;
  if (size && !getFixedSize(block)) checkWhole(size.inputId, getSize(size, block), size.min, size.max);
  for (const { name, min, max, default: usual } of getNumberSettings(block.questionType)) {
    checkWhole(name, block.settings?.[name] ?? usual, min, max);
  }

  Object.assign(errors, getMarkingErrors(block));

  for (const field of ["pageFrom", "pageTo"]) {
    if (!isBlank(block[field])) checkWhole(field, block[field], 1, LIMITS.MAX_PAGE);
  }
  if (!errors.pageTo && block.pageFrom && block.pageTo && Number(block.pageFrom) > Number(block.pageTo)) {
    errors.pageTo = "The last page cannot come before the first page.";
  }

  if (String(block.instructions || "").length > LIMITS.MAX_BLOCK_INSTRUCTIONS) {
    errors.instructions = `Instructions cannot exceed ${LIMITS.MAX_BLOCK_INSTRUCTIONS} characters.`;
  }
  return errors;
}

/** What is wrong with each link, by its input's id. */
function getLinkErrors(links) {
  const errors = {};
  const firstUse = new Map();
  links.forEach((rawUrl, index) => {
    const url = String(rawUrl || "").trim();
    if (!url) return;
    const error = firstUse.has(url) ? `This is the same as link ${firstUse.get(url) + 1}.` : getLinkError(url);
    if (error) errors[`external-link-${index}`] = error;
    if (!firstUse.has(url)) firstUse.set(url, index);
  });
  return errors;
}

/**
 * Errors by input id, in the order of the page, so that the first one can get the focus.
 * `extraErrors` are those that need more than the form to find: of `audience` and of `markingSet-<n>`.
 */
export function validateAssessmentBuilder(formData, questionBlocks = [], passages = [], extraErrors = {}) {
  const errors = {};
  const title = String(formData?.title || "").trim();
  const prompt = String(formData?.prompt || "");

  if (title.length < LIMITS.MIN_TITLE) errors.title = `Title must be at least ${LIMITS.MIN_TITLE} characters.`;
  else if (title.length > LIMITS.MAX_TITLE) errors.title = `Title cannot exceed ${LIMITS.MAX_TITLE} characters.`;
  if (extraErrors.audience) errors.audience = extraErrors.audience;

  Object.assign(errors, getLinkErrors(formData?.externalLinks ?? []));
  if (prompt.length > LIMITS.MAX_PROMPT) {
    errors.prompt = `AI instructions cannot exceed ${LIMITS.MAX_PROMPT} characters.`;
  } else if (!hasUsableSource(formData, questionBlocks)) {
    errors.prompt = "Provide AI instructions here or in every question block, or add a valid resource link.";
  }

  if (questionBlocks.length < LIMITS.MIN_BLOCKS) errors.questionBlocks = "Add at least one question block.";
  else if (questionBlocks.length > LIMITS.MAX_BLOCKS) {
    errors.questionBlocks = `Maximum ${LIMITS.MAX_BLOCKS} question blocks allowed.`;
  }
  const addErrors = (found, index) => {
    for (const [field, message] of Object.entries(found)) errors[`${field}-${index}`] = message;
  };
  const addBlockErrors = (blocks) => 
    blocks.forEach(({ block, index }) => {
      const markingSet = extraErrors[`markingSet-${index}`];
      addErrors({ ...getBlockErrors(block), ...(markingSet && { markingSet }) }, index);
    });
  const { plain, groups } = groupBlocks(questionBlocks, passages);
  addBlockErrors(plain);
  groups.forEach(({ passage, blocks }, index) => {
    addErrors(getPassageErrors(passage, formData), index);
    if (blocks.length === 0) errors[`passage-${index}`] = "Add at least one question block about this passage.";
    addBlockErrors(blocks);
  });

  if (!isWholeNumber(formData?.maxAttempts, LIMITS.MIN_ATTEMPTS, LIMITS.MAX_ATTEMPTS)) {
    errors.maxAttempts = `Enter a whole number from ${LIMITS.MIN_ATTEMPTS} to ${LIMITS.MAX_ATTEMPTS}.`;
  }
  Object.assign(errors, getScheduleErrors(formData));

  const [firstErrorId = null] = Object.keys(errors);
  return { valid: firstErrorId === null, errors, firstErrorId };
}

/**
 * A name for a field that stays the same when its block, passage or link moves.
 * Input ids end in the position, so they pass to another block after a move.
 */
export function getFieldKey(inputId, { questionBlocks, passages, linkEntries }) {
  const [, field, position] = /^(.+)-(\d+)$/.exec(inputId) ?? [];
  if (!field) return inputId;
  const rows = field === "external-link" ? linkEntries : field.startsWith("passage") ? passages : questionBlocks;
  const row = rows[Number(position)];
  return `${field}@${row?.id}`;
}

/** Tells when a block asks for pages that a checked PDF does not have, or returns null. */
export function getPageRangeWarning({ pageFrom, pageTo }, pdfs) {
  const lastWanted = Math.max(Number(pageFrom) || 0, Number(pageTo) || 0);
  const short = pdfs.filter(({ pageCount }) => lastWanted > pageCount);
  if (short.length === 0) return null;
  return short.map(({ name, pageCount }) => `“${name}” has only ${pageCount} ${pageCount === 1 ? "page" : "pages"}.`).join(" ");
}
