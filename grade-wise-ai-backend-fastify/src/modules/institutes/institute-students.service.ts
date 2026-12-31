import { and, asc, count, eq, ilike, inArray, isNotNull, isNull, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "../../db/index.js";
import { classMembers, instituteClasses, instituteMembers, users } from "../../db/schema.js";
import { AppError, ConflictError, NotFoundError } from "../../utils/errors.js";
import { containsPattern } from "../../utils/search-pattern.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import { isAwaitingFirstSignIn, signInStatusColumn, type Transaction } from "../auth/user-accounts.js";
import {
  isActiveMember,
  isInClass,
  isInstituteStudent,
  isManager,
  requireInstituteManager,
  requireInstituteStaff,
  visibleStudents,
  type Requester,
} from "./institute-access.js";
import { endMembership, findActiveMember, lockInstitute } from "./institute-members.js";
import type { StudentsQuery } from "./institutes.schema.js";

/**
 * Current students this institute registered whom its managers may give a new link or password:
 * until they first sign in, and always when they have no email, because nobody else can help them.
 */
export const mayGetNewSignIn = (instituteId: number): SQL =>
  and(
    eq(users.registeredInstituteId, instituteId),
    isInstituteStudent(instituteId),
    or(isAwaitingFirstSignIn, isNull(users.email))
  ) as SQL;

/** Which of these accounts work in the institute, and so cannot be its students. */
export async function findStaffAmong(
  from: Pick<Transaction, "select">,
  instituteId: number,
  userIds: number[]
): Promise<Set<number>> {
  if (userIds.length === 0) return new Set();
  const rows = await from
    .select({ userId: instituteMembers.userId })
    .from(instituteMembers)
    .where(
      and(
        eq(instituteMembers.instituteId, instituteId),
        inArray(instituteMembers.userId, userIds),
        ne(instituteMembers.role, "student"),
        isActiveMember
      )
    );
  return new Set(rows.map(({ userId }) => userId));
}

/** Frees these roll numbers, unless a current student outside `userIds` uses one. */
async function claimRollNumbers(
  trx: Transaction,
  instituteId: number,
  rollNumbers: string[],
  userIds: number[]
): Promise<void> {
  if (rollNumbers.length === 0) return;
  const isTaken = and(eq(instituteMembers.instituteId, instituteId), inArray(instituteMembers.rollNumber, rollNumbers));
  // Someone who left keeps the number only until it is given to someone else. Those who get a
  // new one give up theirs first, so that two students can swap.
  await trx
    .update(instituteMembers)
    .set({ rollNumber: null })
    .where(and(isTaken, or(isNotNull(instituteMembers.leftAt), inArray(instituteMembers.userId, userIds))));
  const [holder] = await trx
    .select({ rollNumber: instituteMembers.rollNumber, name: users.name })
    .from(instituteMembers)
    .innerJoin(users, eq(users.id, instituteMembers.userId))
    .where(isTaken)
    .limit(1);
  if (holder) throw new ConflictError(`Roll number ${holder.rollNumber} already belongs to ${holder.name}.`);
}

/** Adds students as part of a larger save. The caller has checked that they may be added. */
export async function addStudentsWithin(
  trx: Transaction,
  instituteId: number,
  students: { userId: number; rollNumber?: string }[],
  classId?: number
): Promise<void> {
  await lockInstitute(trx, instituteId);
  const numbered = students.filter(({ rollNumber }) => rollNumber !== undefined);
  await claimRollNumbers(
    trx,
    instituteId,
    numbered.map(({ rollNumber }) => rollNumber as string),
    numbered.map(({ userId }) => userId)
  );
  await trx
    .insert(instituteMembers)
    .values(students.map((student) => ({ ...student, instituteId, role: "student" as const })))
    .onConflictDoUpdate({
      target: [instituteMembers.instituteId, instituteMembers.userId],
      set: {
        role: "student",
        leftAt: null,
        // A list without roll numbers keeps those they have.
        rollNumber: sql`coalesce(excluded.roll_number, ${instituteMembers.rollNumber})`,
      },
    });
  if (classId) await addToClassWithin(trx, instituteId, classId, students.map(({ userId }) => userId));
}

/** Adds people to a class. Those who do not belong to its institute are left out. */
export async function addToClassWithin(
  trx: Transaction,
  instituteId: number,
  classId: number,
  userIds: number[]
): Promise<number> {
  const [found] = await trx
    .select({ id: instituteClasses.id })
    .from(instituteClasses)
    .where(and(eq(instituteClasses.id, classId), eq(instituteClasses.instituteId, instituteId)))
    .for("key share");
  if (!found) throw new NotFoundError("Class");
  const members = await trx
    .select({ userId: instituteMembers.userId })
    .from(instituteMembers)
    .where(
      and(eq(instituteMembers.instituteId, instituteId), inArray(instituteMembers.userId, userIds), isActiveMember)
    );
  if (members.length === 0) return 0;
  const added = await trx
    .insert(classMembers)
    .values(members.map(({ userId }) => ({ classId, userId })))
    .onConflictDoNothing()
    .returning({ id: classMembers.id });
  return added.length;
}

/** One page of the students this person may see. */
export async function listStudentsService(instituteId: number, query: StudentsQuery, requester: Requester) {
  const access = await requireInstituteStaff(instituteId, requester);
  const search = query.search ? containsPattern(query.search) : undefined;
  const where = and(
    eq(instituteMembers.instituteId, instituteId),
    visibleStudents(access, requester.id),
    query.classId ? isInClass(query.classId, instituteId) : undefined,
    search
      ? or(ilike(users.name, search), ilike(signInNameColumn, search), ilike(instituteMembers.rollNumber, search))
      : undefined
  );
  const canReissue = isManager(access)
    ? sql<boolean>`(${mayGetNewSignIn(instituteId)}) is true`
    : sql<boolean>`false`;

  const [students, [counts]] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        signInName: signInNameColumn,
        rollNumber: instituteMembers.rollNumber,
        signInStatus: signInStatusColumn,
        canReissue,
        classes: sql<{ id: number; name: string; schoolYear: string }[]>`(
          select coalesce(json_agg(json_build_object(
            'id', ${instituteClasses.id}, 'name', ${instituteClasses.name}, 'schoolYear', ${instituteClasses.schoolYear}
          ) order by ${instituteClasses.schoolYear} desc, ${instituteClasses.name}), '[]'::json)
          from ${classMembers} inner join ${instituteClasses} on ${instituteClasses.id} = ${classMembers.classId}
          where ${classMembers.userId} = ${users.id} and ${instituteClasses.instituteId} = ${instituteId})`,
      })
      .from(instituteMembers)
      .innerJoin(users, eq(users.id, instituteMembers.userId))
      .where(where)
      // The id settles equal names, so no student is repeated or skipped between pages.
      .orderBy(asc(sql`lower(${users.name})`), asc(users.id))
      .limit(query.limit)
      .offset((query.page - 1) * query.limit),
    db
      .select({ total: count() })
      .from(instituteMembers)
      .innerJoin(users, eq(users.id, instituteMembers.userId))
      .where(where),
  ]);
  return { students, total: counts?.total ?? 0, page: query.page, limit: query.limit };
}

async function findStudentToChange(trx: Transaction, instituteId: number, userId: number) {
  await lockInstitute(trx, instituteId);
  const member = await findActiveMember(trx, instituteId, userId);
  if (member?.role !== "student") throw new NotFoundError("Student");
  return member;
}

async function hasNoEmail(trx: Transaction, userId: number): Promise<boolean> {
  const [user] = await trx.select({ email: users.email }).from(users).where(eq(users.id, userId)).limit(1);
  return user?.email === null;
}

export async function updateStudentService(
  instituteId: number,
  userId: number,
  { rollNumber }: { rollNumber: string | null },
  requester: Requester
): Promise<void> {
  await requireInstituteManager(instituteId, requester);
  await db.transaction(async (trx) => {
    const member = await findStudentToChange(trx, instituteId, userId);
    if (!rollNumber && (await hasNoEmail(trx, userId))) {
      throw new AppError("ROLL_NUMBER_NEEDED", "This student has no email and signs in with the roll number. Enter another one instead.", 400);
    }
    if (rollNumber) await claimRollNumbers(trx, instituteId, [rollNumber], [userId]);
    await trx.update(instituteMembers).set({ rollNumber }).where(eq(instituteMembers.id, member.id));
  });
}

/** Takes a student out of the institute. The account and all results stay. */
export async function removeStudentService(
  instituteId: number,
  userId: number,
  requester: Requester
): Promise<void> {
  await requireInstituteManager(instituteId, requester);
  await db.transaction(async (trx) => {
    await endMembership(trx, await findStudentToChange(trx, instituteId, userId));
  });
}
