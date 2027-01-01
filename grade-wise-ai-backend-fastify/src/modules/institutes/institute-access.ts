/**
 * What a person may do in an institute. Every institute check is here, and always reads the
 * membership from the database: the account's own role says nothing about an institute.
 */
import { and, eq, exists, inArray, isNull, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { isAdminRole } from "../../constants/roles.js";
import { db } from "../../db/index.js";
import {
  classMembers,
  instituteClasses,
  instituteMembers,
  institutes,
  users,
  type Institute,
  type InstituteRole,
} from "../../db/schema.js";
import { ForbiddenError, NotFoundError } from "../../utils/errors.js";
import type { Transaction } from "../auth/user-accounts.js";

export interface Requester {
  id: number;
  role: string;
}

/** The database, or the transaction a check is part of. */
export type Reader = Pick<typeof db, "select"> | Transaction;

export interface InstituteAccess {
  institute: Institute;
  /** The requester's role in this institute, or null when they do not belong to it. */
  role: InstituteRole | null;
  /** Site admins and super admins, who may do everything. */
  isSiteAdmin: boolean;
}

/** Everyone except students, highest first. */
export const STAFF_ROLES = ["owner", "admin", "teacher"] as const satisfies readonly InstituteRole[];
export type StaffRole = (typeof STAFF_ROLES)[number];
const MANAGER_ROLES: readonly InstituteRole[] = ["owner", "admin"];

export const isStaffRole = (role: InstituteRole | null): role is StaffRole =>
  role !== null && (STAFF_ROLES as readonly InstituteRole[]).includes(role);

type Rights = Pick<InstituteAccess, "role" | "isSiteAdmin">;

/** Owners and admins: people, classes and settings. */
export const isManager = ({ role, isSiteAdmin }: Rights): boolean =>
  isSiteAdmin || (role !== null && MANAGER_ROLES.includes(role));

/** Owners only: admins, other owners, the AI key and how far admins may go. */
export const isOwner = ({ role, isSiteAdmin }: Rights): boolean => isSiteAdmin || role === "owner";

/** Whether this person may invite, change or remove staff of the given role. */
export const canManageStaff = (rights: Rights, role: InstituteRole): boolean =>
  role === "teacher" ? isManager(rights) : isOwner(rights);

/**
 * Whether this person may hand a colleague's assessments to someone with the given role. Admins
 * who may only view those must not make them their own, or each other's.
 */
export const mayHandOverTo = (access: InstituteAccess, role: StaffRole): boolean =>
  isOwner(access) || role !== "admin" || access.institute.adminAssessmentAccess === "edit";

/** Whether this person may add assessments of their own to the institute. */
export const mayCreateAssessments = (access: InstituteAccess): boolean =>
  isManager(access) || (access.role === "teacher" && access.institute.teachersCanCreate);

/** Whether this person may change marks in the assessments of the institute that they may work on. */
export const mayChangeMarks = (access: InstituteAccess): boolean =>
  access.isSiteAdmin || access.role !== "teacher" || access.institute.teachersCanChangeMarks;

/**
 * A subquery about the row it stands in, as a column. Drizzle leaves out table names in the
 * columns of a query on one table, which would compare the wrong ones. Nesting keeps them.
 */
export const subqueryColumn = <T>(query: SQL) => sql<T>`${query}`;

/** Members who have not left. */
export const isActiveMember = isNull(instituteMembers.leftAt);

export async function findInstituteAccess(
  instituteId: number,
  requester: Requester,
  reader: Reader = db
): Promise<InstituteAccess | null> {
  const [row] = await reader
    .select({ institute: institutes, role: instituteMembers.role })
    .from(institutes)
    .leftJoin(
      instituteMembers,
      and(
        eq(instituteMembers.instituteId, institutes.id),
        eq(instituteMembers.userId, requester.id),
        isActiveMember
      )
    )
    .where(eq(institutes.id, instituteId))
    .limit(1);
  return row ? { ...row, isSiteAdmin: isAdminRole(requester.role) } : null;
}

/** Outsiders get the same answer whether or not the institute exists. */
async function requireAccess(
  instituteId: number,
  requester: Requester,
  isAllowed: (access: InstituteAccess) => boolean,
  message: string
): Promise<InstituteAccess> {
  const access = await findInstituteAccess(instituteId, requester);
  const isInsider = access !== null && (access.isSiteAdmin || isStaffRole(access.role));
  if (!isInsider) throw new NotFoundError("Institute");
  if (!isAllowed(access)) throw new ForbiddenError(message);
  return access;
}

export const requireInstituteStaff = (instituteId: number, requester: Requester) =>
  requireAccess(instituteId, requester, () => true, "");

export const requireInstituteManager = (instituteId: number, requester: Requester) =>
  requireAccess(instituteId, requester, isManager, "Only the institute's owner and admins can do this.");

export const requireInstituteOwner = (instituteId: number, requester: Requester) =>
  requireAccess(instituteId, requester, isOwner, "Only the institute's owner can do this.");

/** Whether this person finds only the students of their own classes. */
export const seesOwnClassesOnly = (access: InstituteAccess): boolean =>
  !isManager(access) && access.institute.teacherStudentAccess === "classes";

// ─── Conditions on `users` ────────────────────────────────────────────────────

/** In a class of the institute that this teacher is in as well. */
const sharesClassWith = (teacherId: number, instituteId: SQL | number): SQL => {
  const classesOfTeacher = db
    .select({ id: classMembers.classId })
    .from(classMembers)
    .where(eq(classMembers.userId, teacherId));
  return exists(
    db
      .select({ id: classMembers.id })
      .from(classMembers)
      .innerJoin(instituteClasses, eq(instituteClasses.id, classMembers.classId))
      .where(
        and(
          eq(classMembers.userId, users.id),
          sql`${instituteClasses.instituteId} = ${instituteId}`,
          inArray(classMembers.classId, classesOfTeacher)
        )
      )
  );
};

/** A student of this institute who has not left. */
export const isInstituteStudent = (instituteId: number): SQL =>
  exists(
    db
      .select({ id: instituteMembers.id })
      .from(instituteMembers)
      .where(
        and(
          eq(instituteMembers.userId, users.id),
          eq(instituteMembers.instituteId, instituteId),
          eq(instituteMembers.role, "student"),
          isActiveMember
        )
      )
  );

/** Is or was a student of this institute: results of those who left still count. */
export const hasStudiedAt = (instituteId: AnyColumn): SQL =>
  exists(
    db
      .select({ id: instituteMembers.id })
      .from(instituteMembers)
      .where(
        and(
          eq(instituteMembers.userId, users.id),
          eq(instituteMembers.instituteId, instituteId),
          eq(instituteMembers.role, "student")
        )
      )
  );

/** The students of an institute that this person may see and enroll. */
export function visibleStudents(access: InstituteAccess, requesterId: number): SQL {
  if (!isManager(access) && access.role !== "teacher") return sql`false`;
  const { id } = access.institute;
  const inOwnClass = seesOwnClassesOnly(access) ? sharesClassWith(requesterId, id) : undefined;
  return and(isInstituteStudent(id), inOwnClass) as SQL;
}

/** Students of the requester's institutes that allow their staff to use them in private work. */
export function studentsSharedForPrivateUse(requesterId: number): SQL {
  return sql`exists (
    select 1
    from ${instituteMembers} as student
    inner join ${instituteMembers} as staff on staff.institute_id = student.institute_id
    inner join ${institutes} on ${institutes.id} = student.institute_id
    where student.user_id = ${users.id} and student.role = 'student' and student.left_at is null
      and staff.user_id = ${requesterId} and staff.role <> 'student' and staff.left_at is null
      and ${institutes.allowsPrivateUse}
      and (
        staff.role <> 'teacher' or ${institutes.teacherStudentAccess} = 'institute'
        or ${sharesClassWith(requesterId, sql`student.institute_id`)}
      )
  )`;
}

/** In this class of this institute. */
export const isInClass = (classId: number, instituteId: number): SQL =>
  exists(
    db
      .select({ id: classMembers.id })
      .from(classMembers)
      .innerJoin(instituteClasses, eq(instituteClasses.id, classMembers.classId))
      .where(
        and(
          eq(classMembers.userId, users.id),
          eq(classMembers.classId, classId),
          eq(instituteClasses.instituteId, instituteId)
        )
      )
  );
