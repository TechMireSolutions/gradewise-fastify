import { z } from "zod";

/** Same rules the web forms show, enforced for direct API calls too. */
export const PasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be less than 128 characters")
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s])/,
    "Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character"
  );

export const MAX_API_KEY_LENGTH = 4096;

/** A Gemini key a user saves on their account. */
export const SaveGeminiKeySchema = z.object({
  apiKey: z.string().trim().min(1, "Enter a Gemini API key.").max(MAX_API_KEY_LENGTH),
});

const positiveId = z.coerce.number().int().positive();

export const IdParamSchema = z.object({
  id: positiveId,
});

export const AssessmentIdParamSchema = z.object({
  assessmentId: positiveId,
});

export const UserIdParamSchema = z.object({
  userId: positiveId,
});

export const SubmissionIdParamSchema = z.object({
  submissionId: positiveId,
});

export const IdStudentIdParamSchema = IdParamSchema.extend({
  studentId: positiveId,
});

export const VerifyTokenParamSchema = z.object({
  token: z.string().min(1),
});

/** Whose assessments a list shows. Only admins may ask for `all`; `institute` needs its id. */
export const AssessmentScopeQuerySchema = z.object({
  scope: z.enum(["mine", "institute", "all"]).default("mine"),
  instituteId: positiveId.optional(),
});
export type AssessmentScopeQuery = z.infer<typeof AssessmentScopeQuerySchema>;

/** The database keeps two decimals of marks; more would be rounded without telling anyone. */
export const hasTwoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
