/** Staff join an institute through a link sent to their own email address. */
import { and, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { instituteInvitations, instituteMembers, institutes, users, type User } from "../../db/schema.js";
import { queueStaffInvitation } from "../../queue/invitations.js";
import { hashPassword } from "../../utils/credentials.js";
import { hashOneTimeToken } from "../../utils/crypto.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { assertNotStopped, findUserByEmail, NO_PENDING_SIGN_IN, type Transaction } from "../auth/user-accounts.js";
import {
  canManageStaff,
  isActiveMember,
  requireInstituteManager,
  type InstituteAccess,
  type Requester,
} from "./institute-access.js";
import { findActiveMember, lockInstitute } from "./institute-members.js";
import type { AcceptInvitationInput, InviteStaffInput } from "./institutes.schema.js";

const ROLE_FORBIDDEN = "Only the institute's owner can invite owners and admins.";

/** Puts the new link in the queue. The old one stops working when the new one is sent. */
async function send(invitationId: number): Promise<{ isLater: boolean }> {
  const { later } = await queueStaffInvitation(invitationId);
  return { isLater: later > 0 };
}

export async function inviteStaffService(
  instituteId: number,
  { name, email, role }: InviteStaffInput,
  requester: Requester
): Promise<{ isLater: boolean }> {
  const access = await requireInstituteManager(instituteId, requester);
  if (!canManageStaff(access, role)) throw new ForbiddenError(ROLE_FORBIDDEN);

  const [member] = await db
    .select({ role: instituteMembers.role })
    .from(instituteMembers)
    .innerJoin(users, eq(users.id, instituteMembers.userId))
    .where(and(eq(instituteMembers.instituteId, instituteId), eq(users.email, email), isActiveMember))
    .limit(1);
  if (member) throw new ConflictError(`This person already belongs to the institute as: ${member.role}.`);

  const invitationId = await db.transaction(async (trx) => {
    await lockInstitute(trx, instituteId);
    const isSame = and(eq(instituteInvitations.instituteId, instituteId), eq(instituteInvitations.email, email));
    const [existing] = await trx.select().from(instituteInvitations).where(isSame).limit(1);
    // An admin must not turn an invitation of the owner into something else.
    if (existing && !canManageStaff(access, existing.role)) throw new ForbiddenError(ROLE_FORBIDDEN);
    if (existing) {
      // The link stays valid until the next one is sent: an email may be on its way right now,
      // and then the queue sends no second one.
      await trx
        .update(instituteInvitations)
        .set({ name, role })
        .where(eq(instituteInvitations.id, existing.id));
      return existing.id;
    }
    const [created] = await trx
      .insert(instituteInvitations)
      .values({ instituteId, email, name, role })
      .returning({ id: instituteInvitations.id });
    if (!created) throw new AppError("CREATE_FAILED", "Failed to save the invitation", 500);
    return created.id;
  });
  return send(invitationId);
}

async function requireInvitation(access: InstituteAccess, invitationId: number) {
  const [invitation] = await db
    .select()
    .from(instituteInvitations)
    .where(and(eq(instituteInvitations.id, invitationId), eq(instituteInvitations.instituteId, access.institute.id)))
    .limit(1);
  if (!invitation) throw new NotFoundError("Invitation");
  if (!canManageStaff(access, invitation.role)) throw new ForbiddenError(ROLE_FORBIDDEN);
  return invitation;
}

export async function resendInvitationService(instituteId: number, invitationId: number, requester: Requester) {
  const access = await requireInstituteManager(instituteId, requester);
  const { id } = await requireInvitation(access, invitationId);
  return send(id);
}

export async function cancelInvitationService(
  instituteId: number,
  invitationId: number,
  requester: Requester
): Promise<void> {
  const access = await requireInstituteManager(instituteId, requester);
  const { id } = await requireInvitation(access, invitationId);
  await db.delete(instituteInvitations).where(eq(instituteInvitations.id, id));
}

// ─── The invited person ───────────────────────────────────────────────────────

/**
 * Whether the person must choose a new password. An account that someone else registered, or
 * that nobody proved to be theirs, may have a password that another person knows.
 */
export const mustChoosePassword = (account: Pick<User, "createdBy" | "verified"> | undefined): boolean =>
  !account || account.createdBy !== null || !account.verified;

const INVALID_INVITATION = () =>
  new AppError("INVITATION_INVALID", "This invitation has expired or was withdrawn. Ask for a new one.", 410);

async function findByToken(from: Pick<typeof db, "select"> | Transaction, token: string) {
  const [found] = await from
    .select({ invitation: instituteInvitations, instituteName: institutes.name })
    .from(instituteInvitations)
    .innerJoin(institutes, eq(institutes.id, instituteInvitations.instituteId))
    .where(eq(instituteInvitations.tokenHash, hashOneTimeToken(token)))
    .limit(1);
  const expiresAt = found?.invitation.expiresAt;
  if (!found || !expiresAt || expiresAt < new Date()) throw INVALID_INVITATION();
  return found;
}

export async function viewInvitationService(token: string) {
  const { invitation, instituteName } = await findByToken(db, token);
  const account = await findUserByEmail(invitation.email);
  return {
    instituteName,
    name: invitation.name,
    email: invitation.email,
    role: invitation.role,
    needsPassword: mustChoosePassword(account),
  };
}

/** The account that joins: created, or raised from student to instructor. Never lowered. */
async function prepareAccount(
  trx: Transaction,
  { email, name }: { email: string; name: string },
  password: string | undefined
): Promise<number> {
  const [account] = await trx.select().from(users).where(eq(users.email, email)).limit(1).for("update");
  const needsPassword = mustChoosePassword(account);
  if (needsPassword && !password) {
    throw new AppError("PASSWORD_REQUIRED", "Choose a password to join.", 400);
  }
  // Nobody else has a claim on the account once its owner has chosen a password.
  const ownPassword =
    needsPassword && password
      ? { password: await hashPassword(password), verified: true, createdBy: null, ...NO_PENDING_SIGN_IN }
      : {};
  if (!account) {
    const [created] = await trx
      .insert(users)
      .values({ email, name, role: "instructor", provider: "manual", ...ownPassword })
      .returning({ id: users.id });
    if (!created) throw new AppError("CREATE_FAILED", "Failed to create the account", 500);
    return created.id;
  }
  assertNotStopped(account);
  const role = account.role === "student" ? "instructor" : account.role;
  await trx
    .update(users)
    .set({ role, ...ownPassword, updatedAt: new Date() })
    .where(eq(users.id, account.id));
  return account.id;
}

/** Opens no session: the person signs in afterwards as usual. */
export async function acceptInvitationService({ token, password }: AcceptInvitationInput) {
  return db.transaction(async (trx) => {
    const { instituteId } = (await findByToken(trx, token)).invitation;
    await lockInstitute(trx, instituteId);
    // Read again behind the lock, so that one link cannot be used twice.
    const { invitation, instituteName } = await findByToken(trx, token);

    const userId = await prepareAccount(trx, invitation, password);
    const member = await findActiveMember(trx, instituteId, userId);
    if (member) throw new ConflictError(`You already belong to this institute as: ${member.role}.`);

    const membership = { role: invitation.role, rollNumber: null, leftAt: null };
    await trx
      .insert(instituteMembers)
      .values({ instituteId, userId, ...membership })
      .onConflictDoUpdate({ target: [instituteMembers.instituteId, instituteMembers.userId], set: membership });
    await trx.delete(instituteInvitations).where(eq(instituteInvitations.id, invitation.id));
    return { email: invitation.email, instituteName };
  });
}
