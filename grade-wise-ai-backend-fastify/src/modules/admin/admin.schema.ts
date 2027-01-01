import { z } from "zod";
import { ASSIGNABLE_ROLES, ROLES } from "../../constants/roles.js";
import { PasswordSchema } from "../../schemas/common.js";

export const AdminOverviewResponseSchema = z.object({
  users: z.object({
    total: z.number(),
    admins: z.number(),
    instructors: z.number(),
    students: z.number(),
    superAdmins: z.number(),
    verified: z.number(),
    unverified: z.number(),
    stopped: z.number(),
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
  status: z.preprocess((val) => (val === "" ? undefined : val), z.enum(["active", "stopped"]).optional()),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

/** `canGiveRole` decides who may give which. */
export const ChangeRoleBodySchema = z.object({
  newRole: z.enum(ASSIGNABLE_ROLES),
});

/** The super admin confirms with their password, or with a new Google sign-in when they have none. */
export const HandOverBodySchema = z.object({
  userId: z.number().int().positive(),
  password: z.string().max(200).optional(),
  idToken: z.string().max(5000).optional(),
});

export const ActivityQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const CreateAdminUserBodySchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: PasswordSchema,
  role: z.enum(ASSIGNABLE_ROLES).default("student"),
});

export type AdminOverviewResponse = z.infer<typeof AdminOverviewResponseSchema>;
export type HandOverBody = z.infer<typeof HandOverBodySchema>;
export type ActivityQuery = z.infer<typeof ActivityQuerySchema>;
export type AdminUsersQuery = z.infer<typeof AdminUsersQuerySchema>;
