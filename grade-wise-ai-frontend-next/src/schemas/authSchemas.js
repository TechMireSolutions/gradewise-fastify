import { z } from "zod";
import { ASSIGNABLE_ROLES } from "../config/roles.js";
import { emailField, matchesConfirmPassword, nameField, passwordField } from "./fields.js";

export const loginSchema = z.object({
  email: emailField,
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
