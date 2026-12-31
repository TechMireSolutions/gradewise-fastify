import { z } from "zod";
import { matchesConfirmPassword, passwordField, requiredEmailField } from "./fields.js";

const personName = z.string().trim().min(2, "Enter the full name").max(100, "Use 100 characters or fewer");
const email = z.string().trim().pipe(requiredEmailField);

/** The same rule as the backend's `RollNumberSchema`. */
export const isRollNumber = (value) => /^[A-Za-z0-9][A-Za-z0-9/-]{0,19}$/.test(value);

/** Empty means that the student has none. */
const rollNumberField = z
  .string()
  .trim()
  .refine((value) => value === "" || isRollNumber(value), "Use up to 20 letters, digits, hyphens and slashes");

export const createInstituteSchema = z.object({
  name: z.string().trim().min(2, "Enter the institute's name").max(120, "Use 120 characters or fewer"),
  code: z
    .string()
    .trim()
    .regex(/^[A-Za-z][A-Za-z0-9]{1,9}$/, "Use 2 to 10 letters and digits, starting with a letter"),
  ownerName: personName,
  ownerEmail: email,
});

export const inviteStaffSchema = z.object({ name: personName, email, role: z.enum(["owner", "admin", "teacher"]) });

export const classSchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(60, "Use 60 characters or fewer"),
  schoolYear: z.string().trim().regex(/^\d{4}(-\d{2})?$/, "Write the year as 2026 or 2026-27"),
});

export const rollNumberSchema = z.object({ rollNumber: rollNumberField });

/** For a student without email, whose roll number is part of the sign-in name. */
export const neededRollNumberSchema = rollNumberSchema.refine(({ rollNumber }) => rollNumber !== "", {
  path: ["rollNumber"],
  message: "This student has no email and signs in with the roll number",
});

export const typedStudentSchema = z
  .object({ name: personName, email: z.union([z.string().trim().length(0), email]), rollNumber: rollNumberField })
  .refine((student) => student.email !== "" || student.rollNumber !== "", {
    path: ["email"],
    message: "Enter an email address, or a roll number below",
  });

export const joinInstituteSchema = z
  .object({ password: passwordField, confirmPassword: z.string() })
  .refine(...matchesConfirmPassword());
