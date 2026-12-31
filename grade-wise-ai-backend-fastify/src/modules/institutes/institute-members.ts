/** Steps shared by every change of who belongs to an institute. */
import { and, eq, inArray } from "drizzle-orm";
import {
  assessments,
  classMembers,
  enrollments,
  instituteClasses,
  instituteMembers,
  institutes,
  type InstituteMember,
} from "../../db/schema.js";
import { NotFoundError } from "../../utils/errors.js";
import { hasNotStarted } from "../assessments/assessments-enrollment.service.js";
import type { Transaction } from "../auth/user-accounts.js";
import { isActiveMember } from "./institute-access.js";

/** Lets changes to one institute's members run one after the other, so that none misses another. */
export async function lockInstitute(trx: Transaction, instituteId: number): Promise<void> {
  const [institute] = await trx
    .select({ id: institutes.id })
    .from(institutes)
    .where(eq(institutes.id, instituteId))
    .for("update");
  if (!institute) throw new NotFoundError("Institute");
}

export async function findActiveMember(
  trx: Transaction,
  instituteId: number,
  userId: number
): Promise<InstituteMember | undefined> {
  const [member] = await trx
    .select()
    .from(instituteMembers)
    .where(and(eq(instituteMembers.instituteId, instituteId), eq(instituteMembers.userId, userId), isActiveMember))
    .limit(1);
  return member;
}

/** Ends a membership. Exams already started keep their enrollment and results. */
export async function endMembership(trx: Transaction, member: InstituteMember): Promise<void> {
  const { instituteId, userId } = member;
  await trx.delete(enrollments).where(
    and(
      eq(enrollments.studentId, userId),
      inArray(
        enrollments.assessmentId,
        trx.select({ id: assessments.id }).from(assessments).where(eq(assessments.instituteId, instituteId))
      ),
      hasNotStarted()
    )
  );
  await trx.delete(classMembers).where(
    and(
      eq(classMembers.userId, userId),
      inArray(
        classMembers.classId,
        trx
          .select({ id: instituteClasses.id })
          .from(instituteClasses)
          .where(eq(instituteClasses.instituteId, instituteId))
      )
    )
  );
  await trx.update(instituteMembers).set({ leftAt: new Date() }).where(eq(instituteMembers.id, member.id));
}
