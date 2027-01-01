/** Stopping accounts, starting them again, erasing personal data and handing over the super admin role. */
import bcrypt from "bcryptjs";
import { and, asc, eq, gt, inArray, isNull, or } from "drizzle-orm";
import { canManageAccount } from "../../constants/roles.js";
import { db } from "../../db/index.js";
import {
  assessmentDrafts,
  assessmentTemplates,
  markingSets,
  assessments,
  classMembers,
  enrollments,
  instituteInvitations,
  instituteMembers,
  preparedExams,
  userAiKeys,
  users,
  type User,
} from "../../db/schema.js";
import { verifyGoogleIdToken } from "../../utils/crypto.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { hasNotStarted } from "../assessments/assessments-enrollment.service.js";
import { NO_PENDING_SIGN_IN, type Transaction } from "../auth/user-accounts.js";
import { isActiveMember, type Requester } from "../institutes/institute-access.js";
import { lockInstitute } from "../institutes/institute-members.js";
import { isInstituteStaff } from "../institutes/institute-staff.service.js";
import { getGoogleProjectId } from "../config/site-settings.js";
import { logActivity, renameInActivityLog } from "./activity-log.js";
import type { HandOverBody } from "./admin.schema.js";

const ERASED_NAME = "Deleted user";
/** A Google sign-in older than this does not prove who is at the computer now. */
const FRESH_GOOGLE_SIGN_IN_MS = 5 * 60 * 1000;

/** The account to change, locked until the end of the transaction. Refuses one the requester may not manage. */
export async function lockManagedAccount(trx: Transaction, userId: number, requester: Requester): Promise<User> {
  const [target] = await trx.select().from(users).where(eq(users.id, userId)).limit(1).for("update");
  if (!target || target.erasedAt) throw new NotFoundError("User");
  if (!canManageAccount(requester.role, target.role)) {
    throw new ForbiddenError("You do not have permission to change this account.");
  }
  return target;
}

/** Doing it twice changes nothing and is logged once. */
async function setStopped(userId: number, requester: Requester, isStopped: boolean): Promise<void> {
  await db.transaction(async (trx) => {
    const target = await lockManagedAccount(trx, userId, requester);
    if ((target.stoppedAt !== null) === isStopped) return;
    await trx
      .update(users)
      .set({ stoppedAt: isStopped ? new Date() : null, updatedAt: new Date() })
      .where(eq(users.id, userId));
    await logActivity(trx, requester.id, { action: isStopped ? "user_stopped" : "user_started", targetId: userId });
  });
}

/** `authenticate` reads the account on every request, so this also ends the sessions that are open. */
export const stopUserService = (userId: number, requester: Requester) => setStopped(userId, requester, true);
export const startUserService = (userId: number, requester: Requester) => setStopped(userId, requester, false);

/** Removes who someone was. Their results stay, without a name, so that no class figure changes. */
export async function eraseUserService(userId: number, requester: Requester): Promise<void> {
  await db.transaction(async (trx) => {
    // Institutes first, like every other change of members, so that two changes never wait for each other.
    const memberships = await trx
      .select({ instituteId: instituteMembers.instituteId })
      .from(instituteMembers)
      .where(and(eq(instituteMembers.userId, userId), isActiveMember))
      .orderBy(asc(instituteMembers.instituteId));
    for (const { instituteId } of memberships) await lockInstitute(trx, instituteId);

    const target = await lockManagedAccount(trx, userId, requester);
    if (!target.stoppedAt) throw new ConflictError("Stop this account first. Only a stopped account can be erased.");
    if (await isInstituteStaff(userId, trx)) {
      throw new ConflictError(
        "This person still works in an institute. Remove them from its staff first, so that someone takes over their assessments."
      );
    }

    // Exams that closed without them stay: a missed subject counts in the results.
    const stillOpen = trx
      .select({ id: assessments.id })
      .from(assessments)
      .where(or(isNull(assessments.closesAt), gt(assessments.closesAt, new Date())));
    await trx
      .delete(enrollments)
      .where(and(eq(enrollments.studentId, userId), inArray(enrollments.assessmentId, stillOpen), hasNotStarted()));
    await trx
      .update(instituteMembers)
      .set({ leftAt: new Date() })
      .where(and(eq(instituteMembers.userId, userId), isActiveMember));
    await trx.update(instituteMembers).set({ rollNumber: null }).where(eq(instituteMembers.userId, userId));
    await trx.delete(classMembers).where(eq(classMembers.userId, userId));
    await trx.delete(userAiKeys).where(eq(userAiKeys.userId, userId));
    await trx.delete(assessmentTemplates).where(eq(assessmentTemplates.ownerId, userId));
    await trx.delete(markingSets).where(eq(markingSets.ownerId, userId));
    await trx.delete(assessmentDrafts).where(eq(assessmentDrafts.ownerId, userId));
    await trx.delete(preparedExams).where(eq(preparedExams.studentId, userId));
    if (target.email) await trx.delete(instituteInvitations).where(eq(instituteInvitations.email, target.email));

    await trx
      .update(users)
      .set({
        name: ERASED_NAME,
        email: null,
        password: null,
        uid: null,
        verified: false,
        ...NO_PENDING_SIGN_IN,
        erasedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
    await logActivity(trx, requester.id, { action: "user_erased", targetId: userId });
    await renameInActivityLog(trx, userId, ERASED_NAME);
  });
}

/** Someone may be sitting at a computer that was left open, so the super admin signs in once more. */
async function confirmIdentity(user: User, { password, idToken }: HandOverBody): Promise<void> {
  if (user.provider === "google") {
    if (!idToken) throw new AppError("GOOGLE_SIGN_IN_REQUIRED", "Sign in with Google once more to confirm.", 400);
    const google = await verifyGoogleIdToken(idToken, await getGoogleProjectId());
    const isFresh = Date.now() - google.signedInAt.getTime() < FRESH_GOOGLE_SIGN_IN_MS;
    if (google.uid !== user.uid || !isFresh) {
      throw new ForbiddenError("Sign in with the Google account of the super admin once more to confirm.");
    }
    return;
  }
  // 403, not 401: the session is fine, and the web app would sign the person out.
  if (!password || !user.password || !(await bcrypt.compare(password, user.password))) {
    throw new ForbiddenError("The password is not correct.");
  }
}

/** Makes an admin the super admin, and the super admin an admin, in one step. */
export async function handOverService(input: HandOverBody, requester: Requester): Promise<void> {
  await db.transaction(async (trx) => {
    // Locked in one order, so that two hand-overs run one after the other.
    const locked = await trx
      .select()
      .from(users)
      .where(inArray(users.id, [requester.id, input.userId]))
      .orderBy(asc(users.id))
      .for("update");
    const current = locked.find(({ id }) => id === requester.id);
    const next = locked.find(({ id }) => id === input.userId);
    if (current?.role !== "super_admin") throw new ForbiddenError("Only the super admin can hand over this role.");
    if (!next || next.erasedAt) throw new NotFoundError("User");
    if (next.role !== "admin" || next.stoppedAt || !next.verified || !next.email) {
      throw new ConflictError("Choose an admin whose account is active and verified.");
    }
    await confirmIdentity(current, input);

    // In this order: the database never allows two super admins, not even for a moment.
    await trx.update(users).set({ role: "admin", updatedAt: new Date() }).where(eq(users.id, current.id));
    await trx.update(users).set({ role: "super_admin", updatedAt: new Date() }).where(eq(users.id, next.id));
    await logActivity(trx, current.id, { action: "super_admin_handed_over", targetId: next.id });
  });
}
