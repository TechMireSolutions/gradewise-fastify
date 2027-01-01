/** How a block's questions are marked, beyond their marks and penalty. Null, as in blocks from before this existed, means the fixed rules. */
import { z } from "zod";
import { CRITERION_KEYS, type BlockMarking, type CriterionKey, type MarkingCriterion } from "../../db/schema.js";
import { roundScore } from "../../utils/scores.js";

const MAX_CRITERIA = 5;
const MAX_CRITERION_NAME = 60;
const MAX_CRITERION_DESCRIPTION = 200;

/** Criteria that every exam language has words for. The AI is told the meaning too. */
const BUILT_IN_CRITERIA = {
  facts: { name: "Correct facts", meaning: "what it says is right, and the important facts are there" },
  explanation: { name: "Explanation", meaning: "it gives reasons or shows how the facts fit together" },
  terms: { name: "Key terms", meaning: "it uses the right words of the subject" },
} satisfies Record<CriterionKey, { name: string; meaning: string }>;

const WeightSchema = z.number().int("Weights must be whole numbers").min(1, "Each weight must be at least 1%").max(100);

const DescriptionSchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_CRITERION_DESCRIPTION, `A description can have at most ${MAX_CRITERION_DESCRIPTION} characters`)
  .optional();

const CriterionSchema = z.union([
  z.strictObject({ key: z.enum(CRITERION_KEYS), weight: WeightSchema, description: DescriptionSchema }),
  z.strictObject({
    name: z.string().trim().min(1, "Name each criterion").max(MAX_CRITERION_NAME, `A name can have at most ${MAX_CRITERION_NAME} characters`),
    weight: WeightSchema,
    description: DescriptionSchema,
  }),
]);

const idOf = (criterion: MarkingCriterion): string =>
  "key" in criterion ? `key:${criterion.key}` : criterion.name.toLowerCase();

const CriteriaSchema = z
  .array(CriterionSchema)
  .min(1, "Add at least one criterion")
  .max(MAX_CRITERIA, `Use at most ${MAX_CRITERIA} criteria`)
  .refine((list) => list.reduce((sum, { weight }) => sum + weight, 0) === 100, "The weights must add up to 100%")
  .refine((list) => new Set(list.map(idOf)).size === list.length, "Each criterion needs its own name");

const PerPairSchema = z.strictObject({ perPair: z.boolean() });
const SameMeaningSchema = z.strictObject({ acceptsSameMeaning: z.boolean() });
const CriteriaMarkingSchema = z.strictObject({ criteria: CriteriaSchema });

/** Any type's setting. `markingFitsType` tells whether the block's type has it. */
export const MarkingSchema = z.union([PerPairSchema, SameMeaningSchema, CriteriaMarkingSchema]);

/** The one setting that a type has. Types that are not here have none. */
const SETTING_OF_TYPE: Record<string, keyof BlockMarking> = {
  matching: "perPair",
  fill_in_the_blank: "acceptsSameMeaning",
  short_answer: "criteria",
};

export function markingFitsType(marking: BlockMarking | null | undefined, questionType: string): boolean {
  const setting = SETTING_OF_TYPE[questionType];
  return !marking || (setting !== undefined && setting in marking);
}

type Marked = { questionType: string; marking?: BlockMarking | null };

export const givesMarksPerPair = ({ questionType, marking }: Marked): boolean =>
  questionType === "matching" && marking?.perPair === true;

/** Blanks where only the exact word counts, so that no AI is needed. */
export const needsExactWord = ({ questionType, marking }: Marked): boolean =>
  questionType === "fill_in_the_blank" && marking?.acceptsSameMeaning === false;

export const getCriteria = ({ questionType, marking }: Marked): MarkingCriterion[] =>
  (questionType === "short_answer" && marking?.criteria) || [];

export const criterionName = (criterion: MarkingCriterion): string =>
  "key" in criterion ? BUILT_IN_CRITERIA[criterion.key].name : criterion.name;

/** What the AI is told about a criterion. The teacher's own words win over the built-in meaning. */
export function describeCriterion(criterion: MarkingCriterion): string {
  const meaning = criterion.description ?? ("key" in criterion ? BUILT_IN_CRITERIA[criterion.key].meaning : null);
  return meaning ? `${criterionName(criterion)}: ${meaning}` : criterionName(criterion);
}

/** Each criterion's share of the marks, to two decimals. Together they are exactly the marks of the question. */
export function splitMarks(criteria: MarkingCriterion[], marks: number): number[] {
  let weightSoFar = 0;
  let marksSoFar = 0;
  return criteria.map(({ weight }) => {
    weightSoFar += weight;
    const upToHere = roundScore((marks * weightSoFar) / 100);
    const share = roundScore(upToHere - marksSoFar);
    marksSoFar = upToHere;
    return share;
  });
}
