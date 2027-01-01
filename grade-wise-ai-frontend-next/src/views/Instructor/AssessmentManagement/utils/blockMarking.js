import { ASSESSMENT_LIMITS as LIMITS } from "../../../../config/assessmentRules.js";
import { findQuestionType } from "../../../../config/questionTypes/index.js";
import { toPayloadMargin } from "../../../../config/questionTypes/numerical.js";
import { CRITERION_KEYS, getCriterionName } from "../../../../utils/markingRules.js";
import { createUniqueId } from "./uniqueId.js";

/** How the marking rules of a block are edited, checked and sent. Null means the rules from before teachers could choose. */

/** Without a `description` the form offers to add one. */
const makeCriterion = (name = "", weight = "", description) => ({
  id: createUniqueId("criterion"),
  name,
  weight,
  ...(description && { description }),
});

/** In the form, built-in criteria are plain names too, so that they can be renamed. */
export const toFormMarking = (marking) =>
  marking?.criteria
    ? { criteria: marking.criteria.map((criterion) => makeCriterion(criterion.name ?? getCriterionName(criterion), criterion.weight, criterion.description)) }
    : (marking ?? null);

/** What a new block starts with. Types without a marking setting have only marks and a penalty. */
export function getDefaultMarking(type) {
  const marking = findQuestionType(type)?.marking;
  return toFormMarking(marking && { [marking.setting]: marking.default });
}

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A name that is still the built-in one is sent as its key, which students see in their own language. */
function toPayloadCriterion({ name, weight, description }) {
  const key = CRITERION_KEYS.find((candidate) => sameName(name, getCriterionName({ key: candidate })));
  return { ...(key ? { key } : { name: name.trim() }), weight: Number(weight), ...(description?.trim() && { description: description.trim() }) };
}

export function toPayloadMarking(marking) {
  if (marking?.criteria) return { criteria: marking.criteria.map(toPayloadCriterion) };
  return marking?.margin ? { margin: toPayloadMargin(marking.margin) } : (marking ?? null);
}

export const getTotalWeight = (criteria) => criteria.reduce((sum, { weight }) => sum + (Number(weight) || 0), 0);

/** What is wrong with the criteria, or null. */
export function getCriteriaError(marking) {
  const criteria = marking?.criteria;
  if (!criteria) return null;
  if (criteria.length === 0) return "Add at least one criterion.";
  if (criteria.some(({ name }) => !name.trim())) return "Name each criterion, or remove it.";
  if (criteria.some(({ name }) => name.trim().length > LIMITS.MAX_CRITERION_NAME)) {
    return `A criterion's name can have at most ${LIMITS.MAX_CRITERION_NAME} characters.`;
  }
  if (criteria.some(({ description = "" }) => description.trim().length > LIMITS.MAX_CRITERION_DESCRIPTION)) {
    return `A description can have at most ${LIMITS.MAX_CRITERION_DESCRIPTION} characters.`;
  }
  if (criteria.some(({ name }, index) => criteria.findIndex((other) => sameName(other.name, name)) < index)) {
    return "Two criteria have the same name.";
  }
  if (criteria.some(({ weight }) => !Number.isInteger(Number(weight)) || Number(weight) < 1)) {
    return "Each weight must be a whole number of at least 1%.";
  }
  const total = getTotalWeight(criteria);
  return total === 100 ? null : `The weights must add up to 100%. They are ${total}% now.`;
}

/** Equal whole weights that add up to 100. The first ones take what is left over. */
export function shareEqually(criteria) {
  const share = Math.floor(100 / criteria.length);
  const extra = 100 - share * criteria.length;
  return criteria.map((criterion, index) => ({ ...criterion, weight: share + (index < extra ? 1 : 0) }));
}

/** With one more criterion, which gets what is missing to 100%. */
export const addCriterion = (criteria) => [...criteria, makeCriterion("", Math.max(0, 100 - getTotalWeight(criteria)) || "")];

/** The penalty at which guessing gains nothing on average, or null where guessing hardly helps. */
export function getFairPenalty(block) {
  const choices = findQuestionType(block.questionType)?.countGuesses?.(block);
  const marks = Number(block.positiveMarks);
  return choices >= 2 && marks > 0 ? Math.round((marks / (choices - 1)) * 100) / 100 : null;
}
