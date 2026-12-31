import { z } from "zod";
import { StudentIdsSchema } from "../assessments/assessments.schema.js";

export const MAX_IMPORT_STUDENTS = 500;

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const name = z.string().trim().min(2).max(100).transform((value) => value.replace(/\s+/g, " "));

/** How new students get their first password. */
const SignInMethodSchema = z.enum(["invite", "temporary_password"]);
export type SignInMethod = z.infer<typeof SignInMethodSchema>;

export const CheckEmailsSchema = z.object({
  emails: z.array(email).min(1).max(MAX_IMPORT_STUDENTS),
});

export const ImportStudentsSchema = z.object({
  students: z
    .array(z.object({ name, email }))
    .min(1)
    .max(MAX_IMPORT_STUDENTS)
    .refine((students) => new Set(students.map((student) => student.email)).size === students.length, {
      message: "Each email address can appear only once.",
    }),
  signInMethod: SignInMethodSchema,
  assessmentId: z.number().int().positive().optional(),
});
export type ImportStudentsInput = z.infer<typeof ImportStudentsSchema>;

export const ReissueSchema = StudentIdsSchema.extend({
  studentIds: StudentIdsSchema.shape.studentIds.max(MAX_IMPORT_STUDENTS),
  signInMethod: SignInMethodSchema,
});
