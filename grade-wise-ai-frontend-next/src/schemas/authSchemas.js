import { z } from "zod";
import { ASSIGNABLE_ROLES } from "../config/roles.js";
import { emailField, matchesConfirmPassword, nameField, passwordField } from "./fields.js";

/** An institute's code, a hyphen and a roll number: how students without email sign in. */
const SIGN_IN_NAME = /^[A-Za-z][A-Za-z0-9]{1,9}-[A-Za-z0-9][A-Za-z0-9/-]{0,19}$/;

export const loginSchema = z.object({
  signInName: z
    .string()
    .trim()
    .refine(
      (value) => SIGN_IN_NAME.test(value) || emailField.safeParse(value).success,
      "Enter your email address, or a sign-in name such as CITY-1042"
    ),
  password: z.string().min(1, "Password is required"),
});

export const signupSchema = z.object({
  name: nameField,
  email: emailField,
  password: passwordField,
});

export const createUserSchema = z
  .object({
    name: nameField,
    email: emailField,
    password: passwordField,
    confirmPassword: z.string().min(1, "Please confirm your password"),
    role: z.enum(ASSIGNABLE_ROLES),
  })
  .refine(...matchesConfirmPassword());
