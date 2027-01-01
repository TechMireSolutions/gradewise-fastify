import { z } from "zod";
import { getCriterionName } from "./markingRules.js";
import { formatScore } from "./questionResult.js";

/** The server has the same limit. */
const MAX_REASON = 500;

/** A mark as typed, also with a decimal comma. */
const toMark = (text) => Number(text.replace(",", "."));

const markSchema = (max) =>
  z
    .string()
    .trim()
    .refine((text) => /^\d+([.,]\d{1,2})?$/.test(text) && toMark(text) <= max, `Enter a mark from 0 to ${max}, with at most two decimals`);

/** The marks to type in: one for each criterion, or a single one. */
function getMarks({ criteriaToMark, rubricBreakdown, score, maxScore, isPendingGrading }, lang) {
  if (criteriaToMark.length === 0) {
    return [{ name: "score", label: "Mark", max: maxScore, value: isPendingGrading ? null : Math.max(0, score) }];
  }
  return criteriaToMark.map(({ key, criterion, maxMarks }, index) => ({
    name: `criterion-${index}`,
    label: getCriterionName({ key, name: criterion }, lang),
    max: maxMarks,
    value: rubricBreakdown?.criteria[index]?.marks ?? (isPendingGrading ? null : 0),
  }));
}

/** Everything `FormDialog` needs to change the mark of a question from `getReviewQuestions`. */
export function getMarkForm(question, lang) {
  const marks = getMarks(question, lang);
  return {
    fields: [
      ...marks.map(({ name, label, max }) => ({
        name,
        label,
        hint: `From 0 to ${formatScore(max)}`,
        inputMode: "decimal",
        isHalf: marks.length > 1,
      })),
      { name: "reason", label: "Reason (optional)", hint: "The student sees this with the new mark.", rows: 3, maxLength: MAX_REASON, dir: "auto" },
    ],
    schema: z.object({
      ...Object.fromEntries(marks.map(({ name, max }) => [name, markSchema(max)])),
      reason: z.string().trim().max(MAX_REASON, `Use ${MAX_REASON} characters or fewer`),
    }),
    initialValues: {
      ...Object.fromEntries(marks.map(({ name, value }) => [name, value === null ? "" : formatScore(value)])),
      reason: "",
    },
    /** What the server expects. */
    toRequest: (values) => {
      const given = marks.map(({ name }) => toMark(values[name].trim()));
      const reason = values.reason.trim();
      return { ...(question.criteriaToMark.length > 0 ? { criteria: given } : { score: given[0] }), ...(reason && { reason }) };
    },
  };
}
