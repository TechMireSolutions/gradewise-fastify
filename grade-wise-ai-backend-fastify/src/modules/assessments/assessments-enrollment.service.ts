import { db } from "../../db/index.js";
import { assessmentAttempts, users, enrollments } from "../../db/schema.js";
import { eq, and, inArray, ne, notExists } from "drizzle-orm";
import { AppError, ConflictError } from "../../utils/errors.js";
import { normalizeEmail } from "../../utils/credentials.js";
import type { Transaction } from "../auth/user-accounts.js";
import { loadAssessmentForManagement } from "./assessments-common.js";

export async function enrollStudentService(
  assessmentId: number,
  email: string,
  userId: number,
  role: string
): Promise<void> {
  await loadAssessmentForManagement(assessmentId, userId, role);

  const student = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.email, normalizeEmail(email)))
    .limit(1);
  if (!student[0] || student[0].role !== "student") {
    throw new AppError("INVALID_STUDENT", "User is not a student or not found", 400);
  }

  const studentId = student[0].id;

  const existing = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(eq(enrollments.assessmentId, assessmentId), eq(enrollments.studentId, studentId)))
    .limit(1);

  if (existing.length > 0) {
    throw new ConflictError("Student is already enrolled in this assessment.");
  }

  await db
    .insert(enrollments)
    .values({ assessmentId, studentId });
}

/** Enrolls students as part of a larger save. The caller has checked access to the assessment. */
export async function enrollStudentsWithin(trx: Transaction, assessmentId: number, studentIds: number[]) {
  // The lock keeps an account from being deleted before its enrollment is saved.
  const students = await trx
    .select({ id: users.id })
    .from(users)
    .where(and(inArray(users.id, studentIds), eq(users.role, "student")))
    .for("key share");
  const added =
    students.length === 0
      ? []
      : await trx
          .insert(enrollments)
          .values(students.map(({ id }) => ({ assessmentId, studentId: id })))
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
 * harmless. Ids that belong to no student are left out and counted.
 */
export async function enrollStudentsService(
  assessmentId: number,
  studentIds: number[],
  userId: number,
  role: string
) {
  await loadAssessmentForManagement(assessmentId, userId, role);
  const requested = [...new Set(studentIds)];
  return db.transaction((trx) => enrollStudentsWithin(trx, assessmentId, requested));
}

/** Enrolls the owner of a new assessment, so that it is ready for them to take. */
export async function enrollOwner(trx: Transaction, assessmentId: number, ownerId: number): Promise<void> {
  await trx.insert(enrollments).values({ assessmentId, studentId: ownerId });
}

/** Lets staff take an exam they manage. Doing it again changes nothing. */
export async function enrollMyselfService(assessmentId: number, userId: number, role: string): Promise<void> {
  await loadAssessmentForManagement(assessmentId, userId, role);
  await db.insert(enrollments).values({ assessmentId, studentId: userId }).onConflictDoNothing();
}

/** Takes back enrollments just made. Students who have started the exam since then stay enrolled. */
export async function undoEnrollmentsService(
  assessmentId: number,
  studentIds: number[],
  userId: number,
  role: string
) {
  await loadAssessmentForManagement(assessmentId, userId, role);
  const given = and(eq(enrollments.assessmentId, assessmentId), inArray(enrollments.studentId, studentIds));
  const hasNoAttempt = notExists(
    db
      .select({ id: assessmentAttempts.id })
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessmentId, assessmentId),
          eq(assessmentAttempts.studentId, enrollments.studentId)
        )
      )
  );
  const removed = await db
    .delete(enrollments)
    .where(and(given, hasNoAttempt))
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
  const { instructorId } = await loadAssessmentForManagement(assessmentId, userId, role);
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      enrolledAt: enrollments.enrolledAt,
    })
    .from(enrollments)
    .innerJoin(users, eq(enrollments.studentId, users.id))
    .where(and(eq(enrollments.assessmentId, assessmentId), ne(enrollments.studentId, instructorId)));
}
