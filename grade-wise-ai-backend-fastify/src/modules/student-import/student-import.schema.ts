import { z } from "zod";
import { StudentIdsSchema } from "../assessments/assessments.schema.js";
import { RollNumberSchema } from "../institutes/institutes.schema.js";

export const MAX_IMPORT_STUDENTS = 500;

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const name = z.string().trim().min(2).max(100).transform((value) => value.replace(/\s+/g, " "));

/** How new students get their first password. */
const SignInMethodSchema = z.enum(["invite", "temporary_password"]);
export type SignInMethod = z.infer<typeof SignInMethodSchema>;

const instituteId = z.number().int().positive().optional();

export const CheckEmailsSchema = z.object({
  emails: z.array(email).min(1).max(MAX_IMPORT_STUDENTS),
  /** Checks them for this institute instead of for private work. */
  instituteId,
});

export type CheckEmailsInput = z.infer<typeof CheckEmailsSchema>;

const hasNoRepeats = (values: (string | undefined)[]) => {
  const given = values.filter((value) => value !== undefined);
  return new Set(given).size === given.length;
};

export const ImportStudentsSchema = z.object({
  students: z
    .array(z.object({ name, email, rollNumber: RollNumberSchema.optional() }))
    .min(1)
    .max(MAX_IMPORT_STUDENTS)
    .refine((students) => hasNoRepeats(students.map((student) => student.email)), {
      message: "Each email address can appear only once.",
    })
    .refine((students) => hasNoRepeats(students.map((student) => student.rollNumber)), {
      message: "Each roll number can appear only once.",
    }),
  signInMethod: SignInMethodSchema,
  assessmentId: z.number().int().positive().optional(),
  /** Adds them to this institute and, with `classId`, to that class. */
  instituteId,
  classId: z.number().int().positive().optional(),
}).refine(({ assessmentId, instituteId }) => !assessmentId || !instituteId, {
  message: "Add students to the institute first, then enroll them.",
  path: ["assessmentId"],
});
export type ImportStudentsInput = z.infer<typeof ImportStudentsSchema>;

export const ReissueSchema = z.object({
  studentIds: StudentIdsSchema.shape.studentIds.max(MAX_IMPORT_STUDENTS),
  signInMethod: SignInMethodSchema,
  /** For students the institute registered. Without it, for those the requester registered privately. */
  instituteId,
});
export type ReissueInput = z.infer<typeof ReissueSchema>;
