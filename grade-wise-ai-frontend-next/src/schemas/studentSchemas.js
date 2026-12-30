import { z } from "zod";
import { emailField, matchesConfirmPassword, nameField, passwordField } from "./fields.js";

export const registerStudentSchema = z
  .object({
    name: nameField,
    email: emailField,
    password: passwordField,
    confirmPassword: z.string(),
  })
  .refine(...matchesConfirmPassword());

export const enrollStudentSchema = z.object({
  email: emailField,
});
