import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { users } from "../../db/schema.js";
import { queueInvitations } from "../../queue/invitations.js";
import { generateTemporaryPassword, hashTemporaryPassword } from "../../utils/credentials.js";
import { AppError } from "../../utils/errors.js";
import { loadAssessmentForManagement } from "../assessments/assessments-common.js";
import { enrollStudentsWithin } from "../assessments/assessments-enrollment.service.js";
import {
  createPendingStudents,
  isAwaitingFirstSignIn,
  NO_PENDING_SIGN_IN,
  type Transaction,
} from "../auth/user-accounts.js";
import type { ImportStudentsInput, SignInMethod } from "./student-import.schema.js";

const TEMPORARY_PASSWORD_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_NEW_ACCOUNTS_PER_DAY = 1000;

/** `unavailable` addresses belong to staff accounts, which are never touched. */
type EmailStatus = "new" | "existing" | "unavailable";

/** Shown to the instructor once and kept nowhere. */
type Credential = { name: string; email: string; password: string };

async function findAccounts(from: Pick<Transaction, "select">, emails: string[]) {
  return from
    .select({ id: users.id, email: users.email, role: users.role })
    .from(users)
    .where(inArray(users.email, emails));
}

export async function checkEmailsService(emails: string[]): Promise<{ email: string; status: EmailStatus }[]> {
  const accounts = await findAccounts(db, emails);
  const roles = new Map(accounts.map(({ email, role }) => [email, role]));
  return emails.map((email) => {
    const role = roles.get(email);
    return { email, status: role === undefined ? "new" : role === "student" ? "existing" : "unavailable" };
  });
}

async function newPassword(signInMethod: SignInMethod) {
  if (signInMethod === "invite") return { plain: null, password: null, temporaryPasswordExpires: null };
  const plain = generateTemporaryPassword();
  return {
    plain,
    password: await hashTemporaryPassword(plain),
    temporaryPasswordExpires: new Date(Date.now() + TEMPORARY_PASSWORD_TTL_MS),
  };
}

/** Stops one instructor account, or a stolen one, from filling the site with accounts. */
async function assertWithinDailyLimit(trx: Transaction, requesterId: number, adding: number) {
  const [row] = await trx
    .select({ created: sql<number>`count(*)::int` })
    .from(users)
    .where(and(eq(users.createdBy, requesterId), gte(users.createdAt, sql`now() - interval '1 day'`)));
  if ((row?.created ?? 0) + adding > MAX_NEW_ACCOUNTS_PER_DAY) {
    throw new AppError(
      "DAILY_LIMIT",
      `You can register up to ${MAX_NEW_ACCOUNTS_PER_DAY} students a day. Import the rest tomorrow.`,
      429
    );
  }
}

/**
 * Creates the accounts that do not exist yet and, with an assessment, enrolls
 * every student on the list. Everything is saved together or not at all.
 * Accounts that already exist are never changed.
 */
export async function importStudentsService(
  { students, signInMethod, assessmentId }: ImportStudentsInput,
  requester: { id: number; role: string }
) {
  if (assessmentId) await loadAssessmentForManagement(assessmentId, requester.id, requester.role);

  const emails = students.map(({ email }) => email);
  const known = new Set((await findAccounts(db, emails)).map(({ email }) => email));
  const pending = await Promise.all(
    students
      .filter(({ email }) => !known.has(email))
      .map(async (student) => ({ ...student, ...(await newPassword(signInMethod)) }))
  );

  const saved = await db.transaction(async (trx) => {
    // Two imports by the same person, such as a double click, run one after the other.
    await trx.select({ id: users.id }).from(users).where(eq(users.id, requester.id)).for("update");
    const taken = new Set((await findAccounts(trx, emails)).map(({ email }) => email));
    const missing = pending.filter(({ email }) => !taken.has(email));
    if (missing.length > 0) await assertWithinDailyLimit(trx, requester.id, missing.length);
    const created =
      missing.length === 0
        ? []
        : await createPendingStudents(
            trx,
            missing.map(({ plain: _plain, ...student }) => student),
            requester.id
          );
    const accounts = await findAccounts(trx, emails);
    const studentIds = accounts.filter(({ role }) => role === "student").map(({ id }) => id);
    const enrollment =
      assessmentId && studentIds.length > 0 ? await enrollStudentsWithin(trx, assessmentId, studentIds) : null;
    return { created, accounts, enrollment };
  });

  const createdEmails = new Set(saved.created.map(({ email }) => email));
  const { later } =
    signInMethod === "invite" ? await queueInvitations(saved.created.map(({ id }) => id)) : { later: 0 };

  return {
    created: saved.created.length,
    existing: saved.accounts
      .filter(({ email, role }) => role === "student" && !createdEmails.has(email))
      .map(({ email }) => email),
    unavailable: saved.accounts.filter(({ role }) => role !== "student").map(({ email }) => email),
    enrolled: saved.enrollment?.enrolledIds.length ?? 0,
    alreadyEnrolled: saved.enrollment?.alreadyEnrolled ?? 0,
    invitationsLater: later,
    credentials: pending.flatMap(({ name, email, plain }): Credential[] =>
      plain && createdEmails.has(email) ? [{ name, email, password: plain }] : []
    ),
  };
}

/**
 * Gives students a new link or temporary password, which ends the old one.
 * Limited to accounts this person registered and nobody has used yet: anything
 * more would let an instructor take over a student's account.
 */
export async function reissueSignInService(
  studentIds: number[],
  signInMethod: SignInMethod,
  requesterId: number
) {
  const requested = [...new Set(studentIds)];
  const passwords = await Promise.all(
    requested.map(async (id) => ({ id, ...(await newPassword(signInMethod)) }))
  );

  const credentials: Credential[] = [];
  const updated = await db.transaction(async (trx) => {
    const ids: number[] = [];
    for (const { id, plain, password, temporaryPasswordExpires } of passwords) {
      const [student] = await trx
        .update(users)
        .set({ ...NO_PENDING_SIGN_IN, password, temporaryPasswordExpires, updatedAt: new Date() })
        .where(and(eq(users.id, id), eq(users.createdBy, requesterId), isAwaitingFirstSignIn))
        .returning({ name: users.name, email: users.email });
      if (!student) continue;
      ids.push(id);
      if (plain) credentials.push({ ...student, password: plain });
    }
    return ids;
  });

  const { later } = signInMethod === "invite" ? await queueInvitations(updated) : { later: 0 };
  return {
    updated: updated.length,
    skipped: requested.length - updated.length,
    invitationsLater: later,
    credentials,
  };
}
