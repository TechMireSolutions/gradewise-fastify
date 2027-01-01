import { getLimits } from "../config/site-settings.js";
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
import { buildSignInName, signInNameColumn } from "../auth/sign-in-name.js";
import { addStudentsWithin, mayGetNewSignIn } from "../institutes/institute-students.service.js";
import { lockInstitute } from "../institutes/institute-members.js";
import { requireInstituteManager, type Requester } from "../institutes/institute-access.js";
import { matchAccounts, type StudentStatus } from "./account-matching.js";
import type {
  CheckStudentsInput,
  ImportStudentsInput,
  ListedStudent,
  ReissueInput,
  SignInMethod,
} from "./student-import.schema.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Shown once and kept nowhere. `signInName` is an email address or, without one, such as "CITY-1042". */
type Credential = { name: string; signInName: string; password: string };

/** Which students on the list are new, already registered, or cannot be used. In the order of the list. */
export async function checkStudentsService(
  { students, instituteId }: CheckStudentsInput,
  requester: Requester
): Promise<StudentStatus[]> {
  if (instituteId) await requireInstituteManager(instituteId, requester);
  return (await matchAccounts(db, students, instituteId)).map(({ status }) => status);
}

/** Without an email address there is nowhere to send a link, so those students get a password. */
async function newPassword(signInMethod: SignInMethod, hasEmail: boolean) {
  if (signInMethod === "invite" && hasEmail) return { plain: null, password: null, temporaryPasswordExpires: null };
  const plain = generateTemporaryPassword();
  const { temporaryPasswordDays } = await getLimits();
  return {
    plain,
    password: await hashTemporaryPassword(plain),
    temporaryPasswordExpires: new Date(Date.now() + temporaryPasswordDays * DAY_MS),
  };
}

/** Stops one instructor account, or a stolen one, from filling the site with accounts. */
async function assertWithinDailyLimit(trx: Transaction, requesterId: number, adding: number) {
  const { newStudentsPerDay } = await getLimits();
  const [row] = await trx
    .select({ created: sql<number>`count(*)::int` })
    .from(users)
    .where(and(eq(users.createdBy, requesterId), gte(users.createdAt, sql`now() - interval '1 day'`)));
  if ((row?.created ?? 0) + adding > newStudentsPerDay) {
    throw new AppError(
      "DAILY_LIMIT",
      `You can register up to ${newStudentsPerDay} students a day. Import the rest tomorrow.`,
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
  const institute = instituteId ? (await requireInstituteManager(instituteId, requester)).institute : null;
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

  const before = await matchAccounts(db, students, instituteId);
  const pending = await Promise.all(
    students.map(async ({ name, email }, index) =>
      before[index]?.status === "new"
        ? { name, email: email ?? null, ...(await newPassword(signInMethod, Boolean(email))) }
        : null
    )
  );

  const saved = await db.transaction(async (trx) => {
    // Two imports by the same person, such as a double click, run one after the other.
    await trx.select({ id: users.id }).from(users).where(eq(users.id, requester.id)).for("update");
    // Before looking who is staff or has which roll number, so that neither changes before the save.
    if (instituteId) await lockInstitute(trx, instituteId);
    const current = await matchAccounts(trx, students, instituteId);
    const missing = pending.filter((student, index) => student !== null && current[index]?.status === "new");
    if (missing.length > 0) await assertWithinDailyLimit(trx, requester.id, missing.length);
    const created =
      missing.length === 0
        ? []
        : await createPendingStudents(
            trx,
            missing.flatMap((student) => {
              if (!student) return [];
              const { plain: _plain, ...account } = student;
              return [account];
            }),
            requester.id,
            instituteId
          );

    const createdIds = new Set(created.map(({ id }) => id));
    const withoutEmail = new Map(created.flatMap(({ id, email, password }) => (email ? [] : [[password, id] as const])));
    const accounts = missing.length === 0 ? current : await matchAccounts(trx, students, instituteId);
    const people = students.map((student, index) => {
      const createdId = student.email ? undefined : withoutEmail.get(pending[index]?.password ?? null);
      const account = createdId ? { status: "existing" as const, userId: createdId } : accounts[index];
      const userId = account?.userId ?? null;
      return {
        ...student,
        userId,
        isCreated: userId !== null && createdIds.has(userId),
        isUsable: account?.status === "existing",
      };
    });

    // Two rows can be one person: once by email address and once by roll number.
    const joining = new Map<number, { userId: number; rollNumber?: string }>();
    for (const { userId, isUsable, rollNumber } of people) {
      if (!userId || !isUsable) continue;
      joining.set(userId, { userId, rollNumber: joining.get(userId)?.rollNumber ?? rollNumber });
    }
    const studentIds = [...joining.keys()];
    if (instituteId && studentIds.length > 0) {
      await addStudentsWithin(trx, instituteId, [...joining.values()], classId);
    }
    // They were named by exact email address, so any student account will do.
    const enrollment =
      assessment && studentIds.length > 0
        ? await enrollStudentsWithin(trx, assessment, studentIds, hasStudentAccount)
        : null;
    return { created, people, enrollment };
  });

  const toSignInName = ({ email, rollNumber }: ListedStudent) =>
    email ?? buildSignInName(institute?.code ?? "", rollNumber ?? "");
  const { later } =
    signInMethod === "invite"
      ? await queueInvitations(saved.created.filter(({ email }) => email).map(({ id }) => id))
      : { later: 0 };

  return {
    created: saved.created.length,
    /** Of those created, how many get their link by email. */
    invited: signInMethod === "invite" ? saved.created.filter(({ email }) => email).length : 0,
    existing: saved.people.filter(({ isUsable, isCreated }) => isUsable && !isCreated).map(toSignInName),
    unavailable: saved.people.filter(({ isUsable }) => !isUsable).map(toSignInName),
    enrolled: saved.enrollment?.enrolledIds.length ?? 0,
    alreadyEnrolled: saved.enrollment?.alreadyEnrolled ?? 0,
    invitationsLater: later,
    credentials: saved.people.flatMap((person, index): Credential[] => {
      const plain = pending[index]?.plain;
      return plain && person.isCreated ? [{ name: person.name, signInName: toSignInName(person), password: plain }] : [];
    }),
  };
}

/**
 * Gives students a new link or temporary password, which ends the old one and every open session.
 * Limited to accounts this person, or the institute they manage, registered and nobody has used
 * yet: anything more would let them take over a student's account. The one exception is
 * `mayGetNewSignIn`: students without email, who have nobody else to ask.
 */
export async function reissueSignInService(
  { studentIds, signInMethod, instituteId }: ReissueInput,
  requester: Requester
) {
  if (instituteId) await requireInstituteManager(instituteId, requester);
  const isAllowed = instituteId
    ? mayGetNewSignIn(instituteId)
    : and(registeredPrivatelyBy(requester.id), isAwaitingFirstSignIn);
  const requested = [...new Set(studentIds)];
  const students = await db
    .select({ id: users.id, name: users.name, email: users.email, signInName: signInNameColumn })
    .from(users)
    .where(and(inArray(users.id, requested), isAllowed));
  const ways = await Promise.all(
    students.map(async (student) => ({ ...student, ...(await newPassword(signInMethod, student.email !== null)) }))
  );

  const credentials: Credential[] = [];
  const invited: number[] = [];
  const updated = await db.transaction(async (trx) => {
    let count = 0;
    for (const { id, name, email, signInName, plain, password, temporaryPasswordExpires } of ways) {
      const [student] = await trx
        .update(users)
        .set({ ...NO_PENDING_SIGN_IN, password, temporaryPasswordExpires, updatedAt: new Date() })
        .where(and(eq(users.id, id), isAllowed))
        .returning({ id: users.id });
      if (!student) continue;
      count += 1;
      if (plain) credentials.push({ name, signInName: signInName ?? "", password: plain });
      else if (email) invited.push(id);
    }
    return count;
  });

  const { later } = invited.length > 0 ? await queueInvitations(invited) : { later: 0 };
  return {
    updated,
    invited: invited.length,
    skipped: requested.length - updated,
    invitationsLater: later,
    credentials,
  };
}
