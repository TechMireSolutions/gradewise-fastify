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

export const ChangeRoleSchema = z.object({
  userId: z.number().int().positive(),
  newRole: z.enum(["super_admin", "admin", "instructor", "student"]),
});

export const ForgotPasswordSchema = z.object({
  email,
});

export const ChangePasswordSchema = z.object({
  resetId: z.string().min(1),
  newPassword: password,
});

export const RememberedLoginSchema = z.object({
  userId: z.number().int().positive(),
});

export const GeminiKeySchema = z.object({
  apiKey: z.string().min(1).max(4096),
});
export type GeminiKeyInput = z.infer<typeof GeminiKeySchema>;

export const UserResponseSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string(),
  role: z.string(),
  verified: z.boolean(),
  provider: z.string(),
  createdAt: z.string().or(z.date()).optional(),
});

export type SignupInput = z.infer<typeof SignupSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type GoogleAuthInput = z.infer<typeof GoogleAuthSchema>;
export type RegisterStudentInput = z.infer<typeof RegisterStudentSchema>;
export type ChangeRoleInput = z.infer<typeof ChangeRoleSchema>;
