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

export const IdParamSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const AssessmentIdParamSchema = z.object({
  assessmentId: z.coerce.number().int().positive(),
});

export const ResourceIdParamSchema = z.object({
  resourceId: z.coerce.number().int().positive(),
});

export const StudentIdParamSchema = z.object({
  studentId: z.coerce.number().int().positive(),
});

export const UserIdParamSchema = z.object({
  userId: z.coerce.number().int().positive(),
});

export const SubmissionIdParamSchema = z.object({
  submissionId: z.coerce.number().int().positive(),
});

export const ResetIdParamSchema = z.object({
  resetId: z.string().min(1),
});

export const IdStudentIdParamSchema = IdParamSchema.extend({
  studentId: z.coerce.number().int().positive(),
});

export const VerifyTokenParamSchema = z.object({
  token: z.string().min(1),
});
