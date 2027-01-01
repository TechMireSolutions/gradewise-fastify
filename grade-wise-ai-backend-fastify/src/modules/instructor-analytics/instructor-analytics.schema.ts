import { z } from "zod";
import { hasTwoDecimals, IdParamSchema, IdStudentIdParamSchema } from "../../schemas/common.js";

export const AssessmentIdParamsSchema = IdParamSchema;
export const AssessmentStudentParamsSchema = IdStudentIdParamSchema;

const positiveId = z.coerce.number().int().positive();
export const AttemptQuestionParamsSchema = z.object({ attemptId: positiveId, questionId: positiveId });

/** How high it may be depends on the question: see `correctGrade`. */
const MarkSchema = z.number().min(0, "A mark cannot be below 0").refine(hasTwoDecimals, "Use at most two decimals");

/** `criteria` holds one mark for each criterion, in their order, for a question that is marked on criteria. */
export const ChangeMarkSchema = z
  .strictObject({
    score: MarkSchema.optional(),
    criteria: z.array(MarkSchema).min(1).optional(),
    reason: z.string().trim().max(500, "Use 500 characters or fewer").optional(),
  })
  .refine(({ score, criteria }) => (score === undefined) !== (criteria === undefined), "Send either a mark or the marks of the criteria");
export type ChangeMarkInput = z.infer<typeof ChangeMarkSchema>;
