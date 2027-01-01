/** The one rule for which students a person may find and enroll. The search and every write use it. */
import { and, eq, exists, isNull, or, sql, type SQL } from "drizzle-orm";
import { isAdminRole } from "../../constants/roles.js";
import { db } from "../../db/index.js";
import { assessments, enrollments, users, type Assessment } from "../../db/schema.js";
import {
  findInstituteAccess,
  studentsSharedForPrivateUse,
  visibleStudents,
  type Requester,
} from "../institutes/institute-access.js";

/**
 * Anyone with a student account whose personal data was not erased. For private work this is enough only when the student was named
 * by exact email address: whoever knows it may enroll them.
 */
export const hasStudentAccount = and(eq(users.role, "student"), isNull(users.erasedAt)) as SQL;

const takesPrivateAssessmentOf = (instructorId: number): SQL =>
  exists(
    db
      .select({ id: enrollments.id })
      .from(enrollments)
      .innerJoin(assessments, eq(enrollments.assessmentId, assessments.id))
      .where(
        and(
          eq(enrollments.studentId, users.id),
          eq(assessments.instructorId, instructorId),
          isNull(assessments.instituteId)
        )
      )
  );

/** Accounts an institute registered belong to nobody's private students, not even to whoever added them. */
export const registeredPrivatelyBy = (instructorId: number): SQL =>
  and(eq(users.createdBy, instructorId), isNull(users.registeredInstituteId)) as SQL;

/** Students this person registered privately or already teaches in private assessments. */
export const privateStudentsOf = (instructorId: number): SQL =>
  and(
    hasStudentAccount,
    or(
      registeredPrivatelyBy(instructorId),
      takesPrivateAssessmentOf(instructorId)
    )
  ) as SQL;

/** The condition on `users` for the students who may be enrolled in this assessment. */
export async function enrollableStudents(
  assessment: Pick<Assessment, "instituteId">,
  requester: Requester
): Promise<SQL> {
  if (assessment.instituteId) {
    // Membership decides, not the account's role: a teacher elsewhere may be a student here.
    const access = await findInstituteAccess(assessment.instituteId, requester);
    return access ? visibleStudents(access, requester.id) : sql`false`;
  }
  // Site admins see every account in the user list anyway.
  if (isAdminRole(requester.role)) return hasStudentAccount;
  return or(
    privateStudentsOf(requester.id),
    and(hasStudentAccount, studentsSharedForPrivateUse(requester.id))
  ) as SQL;
}

/** The same for a student named by exact email address: an institute's assessment still takes only its own. */
export async function enrollableByEmail(
  assessment: Pick<Assessment, "instituteId">,
  requester: Requester
): Promise<SQL> {
  return assessment.instituteId ? enrollableStudents(assessment, requester) : hasStudentAccount;
}
