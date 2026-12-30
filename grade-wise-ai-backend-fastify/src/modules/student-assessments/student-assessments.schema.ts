import { z } from "zod";
import { AssessmentIdParamSchema } from "../../schemas/common.js";

export const StartAssessmentSchema = z.object({
  language: z.string().optional().default("en"),
});
export type StartAssessmentInput = z.infer<typeof StartAssessmentSchema>;

export const SubmitAnswerItemSchema = z.object({
  questionId: z.number().int().positive(),
  answer: z
    .union([z.string(), z.boolean(), z.number(), z.null()])
    .optional()
    .transform((v) => (v == null ? "" : String(v))),
});
export type SubmitAnswerItem = z.infer<typeof SubmitAnswerItemSchema>;

/** Optional student-supplied provider credentials for grading (in-memory only). */
export const EphemeralGradingProviderSchema = z.object({
  provider: z.literal("gemini"),
  apiKey: z.string().min(1).max(4096),
  model: z.string().min(1).max(200).default("gemini-3.5-flash-lite"),
});
export type EphemeralGradingProvider = z.infer<typeof EphemeralGradingProviderSchema>;

export const SubmitAssessmentSchema = z.object({
  attemptId: z.number().int().positive(),
  answers: z.array(SubmitAnswerItemSchema),
  byok: EphemeralGradingProviderSchema.optional(),
});
export type SubmitAssessmentInput = z.infer<typeof SubmitAssessmentSchema>;

export const TestGeminiKeySchema = z.object({
  apiKey: z.string().min(1).max(4096),
  model: z.string().min(1).max(200).optional(),
});
export type TestGeminiKeyInput = z.infer<typeof TestGeminiKeySchema>;

export const SaveStudentGeminiKeySchema = z.object({
  apiKey: z.string().trim().min(1, "Enter a Gemini API key.").max(4096),
});
export type SaveStudentGeminiKeyInput = z.infer<typeof SaveStudentGeminiKeySchema>;

export const AttemptStatusParamSchema = AssessmentIdParamSchema.extend({
  attemptId: z.coerce.number().int().positive(),
});
export type AttemptStatusParam = z.infer<typeof AttemptStatusParamSchema>;
