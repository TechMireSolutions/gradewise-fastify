import { db } from "../../db/index.js";
import {
  assessmentAttempts,
  classMembers,
  enrollments,
  instituteClasses,
  users,
  type Assessment,
} from "../../db/schema.js";
import { and, asc, eq, inArray, ne, notExists, type SQL } from "drizzle-orm";
import { AppError, ConflictError } from "../../utils/errors.js";
import { normalizeEmail } from "../../utils/credentials.js";
import { isUsedAttempt } from "../analytics/shared.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import type { Transaction } from "../auth/user-accounts.js";
import type { Requester } from "../institutes/institute-access.js";
import { loadAssessmentForManagement, loadAssessmentForViewing, loadAssessmentForWriting } from "./assessments-common.js";
import { enrollableByEmail, enrollableStudents } from "./enrollable-students.js";

/** Enrolls one student named by exact email address. */
export async function enrollStudentService(
  assessmentId: number,
  email: string,
  userId: number,
  role: string
): Promise<void> {
  const requester = { id: userId, role };
  const assessment = await loadAssessmentForManagement(assessmentId, userId, role);
  const allowed = await enrollableByEmail(assessment, requester);

  const [student] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, normalizeEmail(email)), allowed))
    .limit(1);
  if (!student) {
    throw new AppError(
      "INVALID_STUDENT",
      assessment.instituteId
        ? "No student of this institute uses that email address."
        : "User is not a student or not found",
      400
    );
  }

  const { enrolledIds } = await db.transaction((trx) =>
    enrollStudentsWithin(trx, assessment, [student.id], allowed)
  );
  if (enrolledIds.length === 0) {
    throw new ConflictError("Student is already enrolled in this assessment.");
  }
}

/** The class each student's results will count for: the chosen one if they are in it, or else their newest. */
async function classOfEach(
  trx: Transaction,
  instituteId: number,
  studentIds: number[],
  chosenClassId: number | undefined
): Promise<Map<number, number>> {
  const rows = await trx
    .select({ studentId: classMembers.userId, classId: classMembers.classId })
    .from(classMembers)
    .innerJoin(instituteClasses, eq(instituteClasses.id, classMembers.classId))
    .where(and(eq(instituteClasses.instituteId, instituteId), inArray(classMembers.userId, studentIds)))
    .orderBy(asc(instituteClasses.schoolYear), asc(instituteClasses.id));
  const newest = new Map(rows.map(({ studentId, classId }) => [studentId, classId]));
  for (const { studentId, classId } of rows) if (classId === chosenClassId) newest.set(studentId, classId);
  return newest;
}

/**
 * Enrolls students as part of a larger save. The caller has checked access to the assessment
 * and says which students are `allowed`. Any other id is left out and counted.
 */
export async function enrollStudentsWithin(
  trx: Transaction,
  { id: assessmentId, instituteId }: Pick<Assessment, "id" | "instituteId">,
  studentIds: number[],
  allowed: SQL,
  chosenClassId?: number
) {
  // The lock keeps an account from being deleted before its enrollment is saved.
  const students = await trx
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.id, studentIds), allowed))
    .for("key share");
  const ids = students.map(({ id }) => id);
  const classes =
    instituteId && ids.length > 0 ? await classOfEach(trx, instituteId, ids, chosenClassId) : undefined;
  const added =
    ids.length === 0
      ? []
      : await trx
          .insert(enrollments)
          .values(ids.map((studentId) => ({ assessmentId, studentId, classId: classes?.get(studentId) })))
          .onConflictDoNothing()
          .returning({ studentId: enrollments.studentId });
  return {
    enrolledIds: added.map(({ studentId }) => studentId),
    alreadyEnrolled: students.length - added.length,
    unavailable: studentIds.length - students.length,
  };
}

/**
 * Enrolls every given student who is not enrolled yet, so sending the same list twice is
 * harmless. Ids the requester may not enroll are left out and counted.
 */
export async function enrollStudentsService(
  assessmentId: number,
  { studentIds, classId }: { studentIds: number[]; classId?: number },
  requester: Requester
) {
  const assessment = await loadAssessmentForManagement(assessmentId, requester.id, requester.role);
  const allowed = await enrollableStudents(assessment, requester);
  const requested = [...new Set(studentIds)];
  return db.transaction((trx) => enrollStudentsWithin(trx, assessment, requested, allowed, classId));
}

/** Enrolls whoever a new assessment belongs to, or who takes one over, so that they can take it. */
export async function enrollOwner(trx: Transaction, assessmentId: number, ownerId: number): Promise<void> {
  await trx.insert(enrollments).values({ assessmentId, studentId: ownerId }).onConflictDoNothing();
}

/** Lets staff take an exam they manage. Doing it again changes nothing. */
export async function enrollMyselfService(assessmentId: number, userId: number, role: string): Promise<void> {
  await loadAssessmentForWriting(assessmentId, userId, role);
  await db.insert(enrollments).values({ assessmentId, studentId: userId }).onConflictDoNothing();
}

/** Enrollments of students who have not started the exam. The others must stay, with their results. */
export const hasNotStarted = (): SQL =>
  notExists(
    db
      .select({ id: assessmentAttempts.id })
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessmentId, enrollments.assessmentId),
          eq(assessmentAttempts.studentId, enrollments.studentId),
          isUsedAttempt
        )
      )
  );

/** Takes back enrollments just made. Students who have started the exam since then stay enrolled. */
export async function undoEnrollmentsService(
  assessmentId: number,
  studentIds: number[],
  userId: number,
  role: string
) {
  await loadAssessmentForManagement(assessmentId, userId, role);
  const given = and(eq(enrollments.assessmentId, assessmentId), inArray(enrollments.studentId, studentIds));
  const removed = await db
    .delete(enrollments)
    .where(and(given, hasNotStarted()))
    .returning({ studentId: enrollments.studentId });
  const kept = await db.select({ studentId: enrollments.studentId }).from(enrollments).where(given);
  return { removed: removed.length, keptStarted: kept.length };
}

export async function unenrollStudentService(
  assessmentId: number,
  studentId: number,
  userId: number,
  role: string
): Promise<void> {
  await loadAssessmentForManagement(assessmentId, userId, role);
  await db
    .delete(enrollments)
    .where(and(eq(enrollments.assessmentId, assessmentId), eq(enrollments.studentId, studentId)));
}

/** Everyone enrolled except the owner, who always is and is not one of the class. */
export async function getEnrolledStudentsService(
  assessmentId: number,
  userId: number,
  role: string
) {
  const { instructorId } = await loadAssessmentForViewing(assessmentId, userId, role);
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      signInName: signInNameColumn,
      role: users.role,
      enrolledAt: enrollments.enrolledAt,
    })
    .from(enrollments)
    .innerJoin(users, eq(enrollments.studentId, users.id))
    .where(and(eq(enrollments.assessmentId, assessmentId), ne(enrollments.studentId, instructorId)));
}
