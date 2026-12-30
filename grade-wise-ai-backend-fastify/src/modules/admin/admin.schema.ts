import { z } from "zod";
import { ASSIGNABLE_ROLES, ROLES } from "../../constants/roles.js";
import { PasswordSchema } from "../../schemas/common.js";

export const AdminOverviewResponseSchema = z.object({
  users: z.object({
    total: z.number(),
    admins: z.number(),
    instructors: z.number(),
    students: z.number(),
    superAdmins: z.number().optional().default(0),
    verified: z.number(),
    unverified: z.number(),
  }),
  assessments: z.object({
    total: z.number(),
    executed: z.number(),
  }),
  attempts: z.object({
    total: z.number(),
    completed: z.number(),
    averageScore: z.number(),
  }),
});

export const AdminUsersQuerySchema = z.object({
  search: z.preprocess((val) => (val === "" ? undefined : val), z.string().optional()),
  role: z.preprocess(
    (val) => (val === "" ? undefined : val),
    z.enum(ROLES).optional()
  ),
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50).optional(),
});

/** Any role is valid input; `canChangeUserRole` decides who may grant which. */
export const ChangeRoleBodySchema = z.object({
  newRole: z.enum(ROLES),
});

export const CreateAdminUserBodySchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: PasswordSchema,
  role: z.enum(ASSIGNABLE_ROLES).default("student"),
});

export type AdminOverviewResponse = z.infer<typeof AdminOverviewResponseSchema>;
export type AdminUsersQuery = z.infer<typeof AdminUsersQuerySchema>;
