import { z } from "zod";
import { ADMIN_ASSESSMENT_ACCESS, TEACHER_STUDENT_ACCESS } from "../../db/schema.js";
import { IdParamSchema, PasswordSchema } from "../../schemas/common.js";
import { STAFF_ROLES } from "./institute-access.js";

const id = z.number().int().positive();
const paramId = z.coerce.number().int().positive();

const PersonNameSchema = z.string().trim().min(2).max(100).transform((value) => value.replace(/\s+/g, " "));
const EmailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());
const InstituteNameSchema = z.string().trim().min(2).max(120);

/** Students without email sign in with this code and their roll number, so it holds no hyphen and never changes. */
export const InstituteCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9]{1,9}$/, "Use 2 to 10 letters and digits, starting with a letter.");

export const RollNumberSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9/-]{0,19}$/, "Use up to 20 letters, digits, hyphens and slashes.");

export const CreateInstituteSchema = z.object({
  name: InstituteNameSchema,
  code: InstituteCodeSchema,
  ownerName: PersonNameSchema,
  ownerEmail: EmailSchema,
});
export type CreateInstituteInput = z.infer<typeof CreateInstituteSchema>;

export const UpdateInstituteSchema = z.object({
  name: InstituteNameSchema.optional(),
  teacherStudentAccess: z.enum(TEACHER_STUDENT_ACCESS).optional(),
  teachersCanCreate: z.boolean().optional(),
  teachersCanChangeMarks: z.boolean().optional(),
  adminAssessmentAccess: z.enum(ADMIN_ASSESSMENT_ACCESS).optional(),
  allowsPrivateUse: z.boolean().optional(),
  endsAtClose: z.boolean().optional(),
  teachersCanChangeMarking: z.boolean().optional(),
});
export type UpdateInstituteInput = z.infer<typeof UpdateInstituteSchema>;

// ─── Staff ────────────────────────────────────────────────────────────────────

const StaffRoleSchema = z.enum(STAFF_ROLES);

export const InviteStaffSchema = z.object({ name: PersonNameSchema, email: EmailSchema, role: StaffRoleSchema });
export type InviteStaffInput = z.infer<typeof InviteStaffSchema>;

export const ChangeStaffRoleSchema = z.object({ role: StaffRoleSchema });
export const RemoveStaffSchema = z.object({
  /** Who takes over their assessments. Needed only when they have some. */
  successorId: id.optional(),
});

const TokenSchema = z.string().min(1).max(200);
export const ViewInvitationSchema = z.object({ token: TokenSchema });
export const AcceptInvitationSchema = z.object({ token: TokenSchema, password: PasswordSchema.optional() });
export type AcceptInvitationInput = z.infer<typeof AcceptInvitationSchema>;

// ─── Students and classes ─────────────────────────────────────────────────────

export const StudentsQuerySchema = z.object({
  search: z.string().trim().max(200).optional(),
  classId: paramId.optional(),
  page: z.coerce.number().int().min(1).max(100_000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
export type StudentsQuery = z.infer<typeof StudentsQuerySchema>;

export const UpdateStudentSchema = z.object({ rollNumber: RollNumberSchema.nullable() });

export const ClassSchema = z.object({
  name: z.string().trim().min(1).max(60),
  schoolYear: z.string().trim().regex(/^\d{4}(-\d{2})?$/, "Write the year as 2026 or 2026-27."),
});
export type ClassInput = z.infer<typeof ClassSchema>;

export const ClassMembersSchema = z.object({ userIds: z.array(id).min(1).max(1000) });

export const UserParamsSchema = IdParamSchema.extend({ userId: paramId });
export const InvitationParamsSchema = IdParamSchema.extend({ invitationId: paramId });
export const ClassParamsSchema = IdParamSchema.extend({ classId: paramId });
