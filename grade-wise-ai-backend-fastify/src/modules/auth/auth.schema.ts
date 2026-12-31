import { z } from "zod";
import { PasswordSchema } from "../../schemas/common.js";

const email = z.string().email();
const password = PasswordSchema;
const personName = z.string().min(2).max(100);

export const SignupSchema = z.object({
  name: personName,
  email,
  password,
  captchaToken: z.string().optional(),
});

export const LoginSchema = z.object({
  email,
  password: z.string().min(1),
  captchaToken: z.string().optional(),
});

export const GoogleAuthSchema = z.object({
  idToken: z.string().min(1),
});

export const RegisterStudentSchema = z.object({
  name: personName,
  email,
  password,
});

export const ForgotPasswordSchema = z.object({
  email,
});

export const ResendVerificationSchema = z.object({
  email,
});

export const ChangePasswordSchema = z.object({
  resetId: z.string().min(1),
  newPassword: password,
});

export const RememberedLoginSchema = z.object({
  userId: z.number().int().positive(),
});
