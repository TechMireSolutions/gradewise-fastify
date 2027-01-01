import { and, eq, isNotNull, isNull, or, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { users, type NewUser, type User } from "../../db/schema.js";
import { hashPassword, normalizeEmail } from "../../utils/credentials.js";
import { AppError, ConflictError, UnauthorizedError } from "../../utils/errors.js";

/** Listed one by one, so a new secret column can never leak by default. */
export const publicUserColumns = {
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  verified: users.verified,
  provider: users.provider,
  uid: users.uid,
  resetTokenExpires: users.resetTokenExpires,
  createdBy: users.createdBy,
  stoppedAt: users.stoppedAt,
  createdAt: users.createdAt,
  updatedAt: users.updatedAt,
};

export type CleanUser = Pick<User, keyof typeof publicUserColumns>;

export async function findUserByEmail(email: string): Promise<User | undefined> {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizeEmail(email)))
    .limit(1);
  return user;
}

export async function findUserById(id: number): Promise<User | undefined> {
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return user;
}

/** The frontend shows its own text for this code. */
export const ACCOUNT_STOPPED = "ACCOUNT_STOPPED";

/** Every way of signing in calls this, but only after the person has proved that the account is theirs. */
export function assertNotStopped(user: Pick<User, "stoppedAt">): void {
  if (user.stoppedAt) throw new UnauthorizedError(ACCOUNT_STOPPED);
}

/** Invited by email: the account has no password until the student chooses one. */
export const isAwaitingInvitedStudent = and(
  eq(users.role, "student"),
  eq(users.provider, "manual"),
  eq(users.verified, false),
  isNull(users.password)
);

/** Students registered from a list who have not chosen their own password yet. */
export const isAwaitingFirstSignIn = or(
  isAwaitingInvitedStudent,
  and(eq(users.role, "student"), isNotNull(users.temporaryPasswordExpires))
);

/** The same rule for an account that is already loaded. */
export function awaitsFirstSignIn(user: User): boolean {
  if (user.role !== "student" || user.provider !== "manual" || user.verified) return false;
  return user.password === null || user.temporaryPasswordExpires !== null;
}

export type SignInStatus = "active" | "invite_waiting" | "invited" | "temporary_password";

export const signInStatusColumn = sql<SignInStatus>`case
  when ${users.temporaryPasswordExpires} is not null then 'temporary_password'
  when not (${isAwaitingInvitedStudent}) then 'active'
  when ${users.inviteSentAt} is null then 'invite_waiting'
  else 'invited' end`;

/** What to clear once a person has proved the account is theirs, or gets a new way in. */
export const NO_PENDING_SIGN_IN = {
  verificationToken: null,
  resetToken: null,
  resetTokenExpires: null,
  temporaryPasswordExpires: null,
  inviteSentAt: null,
} satisfies Partial<NewUser>;

/** Creates an email-and-password account, refusing an address already in use. */
export async function createManualUser(
  input: { name: string; email: string; password: string } & Pick<
    NewUser,
    "role" | "verified" | "verificationToken" | "createdBy"
  >,
  emailTakenMessage = "USER_EXISTS",
  into: Pick<typeof db, "insert"> | Transaction = db
): Promise<User> {
  if (await findUserByEmail(input.email)) throw new ConflictError(emailTakenMessage);

  const [created] = await into
    .insert(users)
    .values({
      ...input,
      name: input.name.trim(),
      email: normalizeEmail(input.email),
      password: await hashPassword(input.password),
      provider: "manual",
    })
    .returning();
  if (!created) throw new AppError("CREATE_FAILED", "Failed to create user", 500);
  return created;
}

export type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Creates student accounts that still need a first password, and returns those
 * created. An address that someone else has just registered is left alone. The hash tells students
 * without an address apart: it has its own salt, so no two are equal.
 */
export function createPendingStudents(
  trx: Transaction,
  students: { name: string; email: string | null; password: string | null; temporaryPasswordExpires: Date | null }[],
  createdBy: number,
  registeredInstituteId: number | null = null
) {
  return trx
    .insert(users)
    .values(
      students.map((student) => ({
        ...student,
        role: "student" as const,
        provider: "manual" as const,
        verified: false,
        createdBy,
        registeredInstituteId,
      }))
    )
    .onConflictDoNothing({ target: users.email })
    .returning({ id: users.id, email: users.email, password: users.password });
}
