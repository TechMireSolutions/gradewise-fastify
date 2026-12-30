import { z } from "zod";
import { AI_DEFAULT_MODELS } from "../../ai/constants.js";
import { AssessmentIdParamSchema, MAX_API_KEY_LENGTH } from "../../schemas/common.js";

export const StartAssessmentSchema = z.object({
  language: z.string().optional().default("en"),
});

export const SubmitAnswerItemSchema = z.object({
  questionId: z.number().int().positive(),
  answer: z
    .union([z.string(), z.boolean(), z.number(), z.null()])
    .optional()
    .transform((v) => (v == null ? "" : String(v))),
});

/** Optional student-supplied provider credentials for grading (in-memory only). */
const EphemeralGradingProviderSchema = z.object({
  provider: z.literal("gemini"),
  apiKey: z.string().min(1).max(MAX_API_KEY_LENGTH),
  model: z.string().min(1).max(200).default(AI_DEFAULT_MODELS.gemini),
});

export const SubmitAssessmentSchema = z.object({
  attemptId: z.number().int().positive(),
  answers: z.array(SubmitAnswerItemSchema),
  byok: EphemeralGradingProviderSchema.optional(),
});

export const TestGeminiKeySchema = z.object({
  apiKey: z.string().min(1).max(MAX_API_KEY_LENGTH),
  model: z.string().min(1).max(200).optional(),
});

export const AttemptStatusParamSchema = AssessmentIdParamSchema.extend({
  attemptId: z.coerce.number().int().positive(),
});
