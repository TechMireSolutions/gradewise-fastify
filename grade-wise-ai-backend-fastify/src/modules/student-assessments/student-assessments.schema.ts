import { z } from "zod";
import { AssessmentIdParamSchema } from "../../schemas/common.js";
import { ProviderEnum } from "../../ai/constants.js";

export const StartAssessmentSchema = z.object({
  language: z.string().optional().default("en"),
});
export type StartAssessmentInput = z.infer<typeof StartAssessmentSchema>;

export const SubmitAnswerItemSchema = z.object({
  questionId: z.number().int().positive(),
  answer: z.string(),
});
export type SubmitAnswerItem = z.infer<typeof SubmitAnswerItemSchema>;

/** Optional student-supplied provider credentials for grading (in-memory only). */
export const EphemeralGradingProviderSchema = z.object({
  provider: ProviderEnum,
  apiKey: z.string().min(1).max(4096),
  model: z.string().min(1).max(200),
});
export type EphemeralGradingProvider = z.infer<typeof EphemeralGradingProviderSchema>;

export const SubmitAssessmentSchema = z.object({
  attemptId: z.number().int().positive(),
  answers: z.array(SubmitAnswerItemSchema),
  byok: EphemeralGradingProviderSchema.optional(),
});
export type SubmitAssessmentInput = z.infer<typeof SubmitAssessmentSchema>;

export const AttemptStatusParamSchema = AssessmentIdParamSchema.extend({
  attemptId: z.coerce.number().int().positive(),
});
export type AttemptStatusParam = z.infer<typeof AttemptStatusParamSchema>;
