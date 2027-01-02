/** The owners, admins and teachers of an institute. */
import { and, asc, count, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessments, exams, instituteInvitations, instituteMembers, institutes, users } from "../../db/schema.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { startReadingSources } from "../../queue/source-reading.js";
import { copyAssessment } from "../assessments/assessments-crud.service.js";
import { enrollOwner } from "../assessments/assessments-enrollment.service.js";
import type { Transaction } from "../auth/user-accounts.js";
import {
  canManageStaff,
  isActiveMember,
  isStaffRole,
  mayHandOverTo,
  requireInstituteManager,
  type InstituteAccess,
  type Requester,
  type StaffRole,
} from "./institute-access.js";
import { endMembership, findActiveMember, lockInstitute } from "./institute-members.js";

/** Whether this person works in any institute, which needs an instructor's account. */
export async function isInstituteStaff(userId: number, from: Pick<typeof db, "select"> = db): Promise<boolean> {
  const [member] = await from
    .select({ id: instituteMembers.id })
    .from(instituteMembers)
    .where(and(eq(instituteMembers.userId, userId), ne(instituteMembers.role, "student"), isActiveMember))
    .limit(1);
  return member !== undefined;
}

/** The names of the institutes where each of these people is the only owner who can sign in. */
export async function institutesOwnedOnlyBy(userIds: number[]): Promise<Map<number, string[]>> {
  const rows = await db
    .select({ userId: instituteMembers.userId, name: institutes.name })
    .from(instituteMembers)
    .innerJoin(institutes, eq(institutes.id, instituteMembers.instituteId))
    .where(
      and(
        inArray(instituteMembers.userId, userIds),
        eq(instituteMembers.role, "owner"),
        isActiveMember,
        sql`not exists (
          select 1 from ${instituteMembers} as other
          inner join ${users} as account on account.id = other.user_id
          where other.institute_id = ${institutes.id} and other.user_id <> ${instituteMembers.userId}
            and other.role = 'owner' and other.left_at is null and account.stopped_at is null
        )`
      )
    );
  const names = new Map<number, string[]>();
  for (const { userId, name } of rows) names.set(userId, [...(names.get(userId) ?? []), name]);
  return names;
}

export async function listStaffService(instituteId: number, requester: Requester) {
  const access = await requireInstituteManager(instituteId, requester);
  const [staff, invitations] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: instituteMembers.role,
        joinedAt: instituteMembers.joinedAt,
        assessmentCount: sql<number>`(select count(*)::int from ${assessments}
          where ${assessments.instructorId} = ${users.id} and ${assessments.instituteId} = ${instituteId})`,
      })
      .from(instituteMembers)
      .innerJoin(users, eq(users.id, instituteMembers.userId))
      .where(and(eq(instituteMembers.instituteId, instituteId), ne(instituteMembers.role, "student"), isActiveMember))
      .orderBy(asc(instituteMembers.role), asc(users.name)),
    db
      .select({
        id: instituteInvitations.id,
        name: instituteInvitations.name,
        email: instituteInvitations.email,
        role: instituteInvitations.role,
        sentAt: instituteInvitations.sentAt,
        expiresAt: instituteInvitations.expiresAt,
      })
      .from(instituteInvitations)
      .where(eq(instituteInvitations.instituteId, instituteId))
      .orderBy(asc(instituteInvitations.createdAt)),
  ]);
  const withRights = <T extends { role: Parameters<typeof canManageStaff>[1] }>(person: T) => ({
    ...person,
    canChange: canManageStaff(access, person.role),
  });
  return { staff: staff.map(withRights), invitations: invitations.map(withRights) };
}

async function assertAnotherOwner(trx: Transaction, instituteId: number, userId: number): Promise<void> {
  const [others] = await trx
    .select({ total: count() })
    .from(instituteMembers)
    .where(
      and(
        eq(instituteMembers.instituteId, instituteId),
        eq(instituteMembers.role, "owner"),
        ne(instituteMembers.userId, userId),
        isActiveMember
      )
    );
  if ((others?.total ?? 0) === 0) {
    throw new ConflictError("An institute needs an owner. Make someone else an owner first.");
  }
}

/** The member of staff to change, when the requester may change someone with that role. */
async function findStaffToChange(trx: Transaction, access: InstituteAccess, userId: number) {
  await lockInstitute(trx, access.institute.id);
  const member = await findActiveMember(trx, access.institute.id, userId);
  if (!member || !isStaffRole(member.role)) throw new NotFoundError("Member of staff");
  if (!canManageStaff(access, member.role)) {
    throw new ForbiddenError("Only the institute's owner can change its owners and admins.");
  }
  return member;
}

export async function changeStaffRoleService(
  instituteId: number,
  userId: number,
  role: StaffRole,
  requester: Requester
): Promise<void> {
  const access = await requireInstituteManager(instituteId, requester);
  if (!canManageStaff(access, role)) {
    throw new ForbiddenError("Only the institute's owner can choose its owners and admins.");
  }
  await db.transaction(async (trx) => {
    const member = await findStaffToChange(trx, access, userId);
    if (member.role === role) return;
    if (member.role === "owner") await assertAnotherOwner(trx, instituteId, userId);
    await trx.update(instituteMembers).set({ role }).where(eq(instituteMembers.id, member.id));
  });
}

/**
 * Removes someone from the staff. The institute keeps their assessments with all results, which
 * a colleague takes over. They get private copies, without students or results.
 */
export async function removeStaffService(
  instituteId: number,
  userId: number,
  successorId: number | undefined,
  requester: Requester
): Promise<{ handedOver: number }> {
  const access = await requireInstituteManager(instituteId, requester);
  const copiesWithSources: number[] = [];
  const result = await db.transaction(async (trx) => {
    const member = await findStaffToChange(trx, access, userId);
    if (member.role === "owner") await assertAnotherOwner(trx, instituteId, userId);

    const isTheirs = and(eq(assessments.instituteId, instituteId), eq(assessments.instructorId, userId));
    const written = await trx.select().from(assessments).where(isTheirs).for("update");
    if (written.length > 0) {
      const successor = successorId ? await findActiveMember(trx, instituteId, successorId) : undefined;
      if (!successor || successor.userId === userId || !isStaffRole(successor.role)) {
        throw new AppError(
          "SUCCESSOR_REQUIRED",
          "Choose a member of staff who takes over this person's assessments.",
          422
        );
      }
      if (!mayHandOverTo(access, successor.role)) {
        throw new ForbiddenError(
          "Admins of this institute may only view assessments. Choose a teacher or an owner to take over."
        );
      }
      for (const assessment of written.filter(({ isReady }) => isReady)) {
        const copy = await copyAssessment(trx, assessment, { title: assessment.title, ownerId: userId, instituteId: null });
        if (copy.externalLinks?.length) copiesWithSources.push(copy.id);
      }
      await trx.update(assessments).set({ instructorId: successor.userId }).where(isTheirs);
      // An exam of their own holds only assessments of theirs, so it goes to the same person.
      await trx
        .update(exams)
        .set({ ownerId: successor.userId })
        .where(and(eq(exams.instituteId, instituteId), eq(exams.ownerId, userId)));
      for (const { id } of written) await enrollOwner(trx, id, successor.userId);
    }
    await endMembership(trx, member);
    return { handedOver: written.length };
  });
  for (const id of copiesWithSources) await startReadingSources(id);
  return result;
}
