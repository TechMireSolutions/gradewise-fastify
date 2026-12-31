import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { users } from "../../db/schema.js";
import { queueInvitations } from "../../queue/invitations.js";
import { generateTemporaryPassword, hashTemporaryPassword } from "../../utils/credentials.js";
import { AppError } from "../../utils/errors.js";
import { loadAssessmentForManagement } from "../assessments/assessments-common.js";
import { enrollStudentsWithin } from "../assessments/assessments-enrollment.service.js";
import { hasStudentAccount, registeredPrivatelyBy } from "../assessments/enrollable-students.js";
import {
  createPendingStudents,
  isAwaitingFirstSignIn,
  NO_PENDING_SIGN_IN,
  type Transaction,
} from "../auth/user-accounts.js";
import { addStudentsWithin, findStaffAmong } from "../institutes/institute-students.service.js";
import { lockInstitute } from "../institutes/institute-members.js";
import { requireInstituteManager, type Requester } from "../institutes/institute-access.js";
import type { CheckEmailsInput, ImportStudentsInput, ReissueInput, SignInMethod } from "./student-import.schema.js";

const TEMPORARY_PASSWORD_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MAX_NEW_ACCOUNTS_PER_DAY = 1000;

/** `unavailable` addresses belong to staff, who are never added as students. */
type EmailStatus = "new" | "existing" | "unavailable";

/** Shown once and kept nowhere. */
type Credential = { name: string; email: string; password: string };

async function findAccounts(from: Pick<Transaction, "select">, emails: string[]) {
  return from
    .select({ id: users.id, email: users.email, role: users.role })
    .from(users)
    .where(inArray(users.email, emails));
}

/**
 * Which of these accounts can be a student here. In an institute that is everyone but its own
 * staff, because a teacher elsewhere may study there. Privately it is only student accounts.
 */
async function findUsable(
  from: Pick<Transaction, "select">,
  accounts: Awaited<ReturnType<typeof findAccounts>>,
  instituteId: number | undefined
): Promise<Set<number>> {
  if (!instituteId) return new Set(accounts.filter(({ role }) => role === "student").map(({ id }) => id));
  const staff = await findStaffAmong(from, instituteId, accounts.map(({ id }) => id));
  return new Set(accounts.map(({ id }) => id).filter((id) => !staff.has(id)));
}

export async function checkEmailsService(
  { emails, instituteId }: CheckEmailsInput,
  requester: Requester
): Promise<{ email: string; status: EmailStatus }[]> {
  if (instituteId) await requireInstituteManager(instituteId, requester);
  const accounts = await findAccounts(db, emails);
  const usable = await findUsable(db, accounts, instituteId);
  const statuses = new Map<string, EmailStatus>(
    accounts.map(({ id, email }) => [email, usable.has(id) ? "existing" : "unavailable"])
  );
  return emails.map((email) => ({ email, status: statuses.get(email) ?? "new" }));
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
 * Creates the accounts that do not exist yet, then enrolls every student on the list in the
 * assessment or adds them to the institute. Everything is saved together or not at all.
 * Accounts that already exist are never changed.
 */
export async function importStudentsService(
  { students, signInMethod, assessmentId, instituteId, classId }: ImportStudentsInput,
  requester: Requester
) {
  if (instituteId) await requireInstituteManager(instituteId, requester);
  const assessment = assessmentId
    ? await loadAssessmentForManagement(assessmentId, requester.id, requester.role)
    : null;
  if (assessment?.instituteId) {
    throw new AppError(
      "INSTITUTE_ASSESSMENT",
      "This assessment belongs to an institute. Its owner or admins add new students there.",
      400
    );
  }

  const emails = students.map(({ email }) => email);
  const known = new Set((await findAccounts(db, emails)).map(({ email }) => email));
  const pending = await Promise.all(
    students
      .filter(({ email }) => !known.has(email))
      .map(async ({ name, email }) => ({ name, email, ...(await newPassword(signInMethod)) }))
  );

  const saved = await db.transaction(async (trx) => {
    // Two imports by the same person, such as a double click, run one after the other.
    await trx.select({ id: users.id }).from(users).where(eq(users.id, requester.id)).for("update");
    // Before looking who is staff, so that nobody joins the staff between that and the save.
    if (instituteId) await lockInstitute(trx, instituteId);
    const taken = new Set((await findAccounts(trx, emails)).map(({ email }) => email));
    const missing = pending.filter(({ email }) => !taken.has(email));
    if (missing.length > 0) await assertWithinDailyLimit(trx, requester.id, missing.length);
    const created =
      missing.length === 0
        ? []
        : await createPendingStudents(
            trx,
            missing.map(({ plain: _plain, ...student }) => student),
            requester.id,
            instituteId
          );
    const accounts = await findAccounts(trx, emails);
    const usable = await findUsable(trx, accounts, instituteId);
    const studentIds = [...usable];
    if (instituteId && studentIds.length > 0) {
      const rollNumbers = new Map(students.map(({ email, rollNumber }) => [email, rollNumber]));
      const joining = accounts
        .filter(({ id }) => usable.has(id))
        .map(({ id, email }) => ({ userId: id, rollNumber: rollNumbers.get(email) }));
      await addStudentsWithin(trx, instituteId, joining, classId);
    }
    // They were named by exact email address, so any student account will do.
    const enrollment =
      assessment && studentIds.length > 0
        ? await enrollStudentsWithin(trx, assessment, studentIds, hasStudentAccount)
        : null;
    return { created, accounts, usable, enrollment };
  });

  const createdEmails = new Set(saved.created.map(({ email }) => email));
  const { later } =
    signInMethod === "invite" ? await queueInvitations(saved.created.map(({ id }) => id)) : { later: 0 };

  return {
    created: saved.created.length,
    existing: saved.accounts
      .filter(({ id, email }) => saved.usable.has(id) && !createdEmails.has(email))
      .map(({ email }) => email),
    unavailable: saved.accounts.filter(({ id }) => !saved.usable.has(id)).map(({ email }) => email),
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
 * Limited to accounts this person, or the institute they manage, registered and
 * nobody has used yet: anything more would let them take over a student's account.
 */
export async function reissueSignInService(
  { studentIds, signInMethod, instituteId }: ReissueInput,
  requester: Requester
) {
  if (instituteId) await requireInstituteManager(instituteId, requester);
  const registeredHere = instituteId
    ? eq(users.registeredInstituteId, instituteId)
    : registeredPrivatelyBy(requester.id);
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
        .where(and(eq(users.id, id), registeredHere, isAwaitingFirstSignIn))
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
