import bcrypt from "bcryptjs";
import { db, users } from "../../db/index.js";
import { eq, desc, sql } from "drizzle-orm";
import type { User } from "../../db/schema.js";
import { isDevelopment } from "../../config/env.js";
import { isAdminRole } from "../../constants/roles.js";
import { normalizeEmail } from "../../utils/credentials.js";
import { hasStudentAccount, privateStudentsOf, registeredPrivatelyBy } from "../assessments/enrollable-students.js";
import {
  createManualUser,
  findUserByEmail,
  findUserById,
  assertNotStopped,
  isAwaitingFirstSignIn,
  NO_PENDING_SIGN_IN,
  signInStatusColumn,
} from "./user-accounts.js";
import { findUserBySignInName, signInNameColumn } from "./sign-in-name.js";
import { issueResetToken } from "./auth-recovery.service.js";
import {
  ServiceUnavailableError,
  ConflictError,
  AppError,
  UnauthorizedError,
} from "../../utils/errors.js";
import { verifyRememberToken } from "../../utils/remember-token.js";
import { getGoogleProjectId } from "../config/site-settings.js";
import { sendVerificationEmail } from "../../utils/email.js";
import { generateOneTimeToken, hashOneTimeToken, verifyGoogleIdToken } from "../../utils/crypto.js";

export {
  verifyEmailService,
  resendVerificationService,
  forgotPasswordService,
  changePasswordService,
} from "./auth-recovery.service.js";

// ─── User queries ─────────────────────────────────────────────────────────────

export async function getRegisteredStudentsService(requesterId: number, requesterRole: string) {
  const whereClause = isAdminRole(requesterRole) ? hasStudentAccount : privateStudentsOf(requesterId);

  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      signInName: signInNameColumn,
      role: users.role,
      createdAt: users.createdAt,
      signInStatus: signInStatusColumn,
      canReissue: sql<boolean>`(${registeredPrivatelyBy(requesterId)} and ${isAwaitingFirstSignIn}) is true`,
    })
    .from(users)
    .where(whereClause)
    .orderBy(desc(users.createdAt));
}

// ─── Signup ───────────────────────────────────────────────────────────────────

export async function signupService(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: User; emailSent: boolean }> {
  const isDev = isDevelopment();
  const verificationToken = generateOneTimeToken();

  const newUser = await createManualUser({
    name: input.name,
    email: input.email,
    password: input.password,
    role: "student",
    verified: isDev,
    verificationToken: isDev ? null : hashOneTimeToken(verificationToken),
  });

  let emailSent = false;
  if (!isDev) {
    try {
      await sendVerificationEmail(input.email, input.name, verificationToken);
      emailSent = true;
    } catch {
      // Do not leave an unverifiable, permanently locked account behind.
      await db.delete(users).where(eq(users.id, newUser.id));
      throw new ServiceUnavailableError(
        "Could not send the verification email. Please try again later."
      );
    }
  }

  return { user: newUser, emailSent };
}

// ─── Google Auth (Firebase Token Flow) ────────────────────────────────────────

async function assertGoogleAccountIsFree(uid: string, userId: number): Promise<void> {
  const [owner] = await db.select({ id: users.id }).from(users).where(eq(users.uid, uid)).limit(1);
  if (owner && owner.id !== userId) throw new ConflictError("GOOGLE_ACCOUNT_LINKED");
}

export async function googleAuthService(input: {
  idToken: string;
}): Promise<User> {
  const verified = await verifyGoogleIdToken(input.idToken, await getGoogleProjectId());
  const normalizedEmail = normalizeEmail(verified.email);

  let user = await findUserByEmail(normalizedEmail);
  if (!user) {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, verified.uid))
      .limit(1);
    if (existing[0]) throw new ConflictError("GOOGLE_ACCOUNT_LINKED");

    const [created] = await db
      .insert(users)
      .values({
        name: verified.name,
        email: normalizedEmail,
        role: "student",
        verified: true,
        provider: "google",
        uid: verified.uid,
      })
      .returning();

    if (!created) throw new AppError("CREATE_FAILED", "Failed to create user", 500);
    user = created;
  } else {
    if (user.uid && user.uid !== verified.uid) {
      throw new ConflictError("GOOGLE_ACCOUNT_LINKED");
    }
    assertNotStopped(user);
    if (!user.verified) {
      // Whoever signed up with this email never proved they own it, but Google
      // just did for the current person. Drop everything the original signup
      // chose so its password can never open the real owner's account. The
      // owner can still set a password through "Forgot password".
      await assertGoogleAccountIsFree(verified.uid, user.id);

      const [updated] = await db
        .update(users)
        .set({
          name: verified.name,
          uid: verified.uid,
          verified: true,
          password: null,
          ...NO_PENDING_SIGN_IN,
          updatedAt: new Date(),
        })
        .where(eq(users.id, user.id))
        .returning();
      if (!updated) throw new AppError("UPDATE_FAILED", "Failed to sign in", 500);
      user = updated;
    } else if (!user.uid && !user.password) {
      // The site moved to another Firebase project, which gives everyone a new id.
      await assertGoogleAccountIsFree(verified.uid, user.id);
      const [linked] = await db
        .update(users)
        .set({ uid: verified.uid, updatedAt: new Date() })
        .where(eq(users.id, user.id))
        .returning();
      if (!linked) throw new AppError("UPDATE_FAILED", "Failed to sign in", 500);
      user = linked;
    }
  }
  return user;
}

// ─── Login ────────────────────────────────────────────────────────────────────

/**
 * Checks a temporary password handed out by an instructor. It never signs the
 * student in: it only gives the one-time token for choosing their own password.
 */
async function exchangeTemporaryPassword(user: User, password: string): Promise<{ resetId: string }> {
  // Someone given a staff role meanwhile must prove the address is theirs.
  if (user.role !== "student") throw new UnauthorizedError("EMAIL_NOT_VERIFIED");
  if (!user.password || !(await bcrypt.compare(password, user.password))) {
    throw new UnauthorizedError("INVALID_CREDENTIALS");
  }
  if (!user.temporaryPasswordExpires || user.temporaryPasswordExpires < new Date()) {
    throw new UnauthorizedError("TEMPORARY_PASSWORD_EXPIRED");
  }
  assertNotStopped(user);
  return { resetId: await issueResetToken(user.id) };
}

/** Returns the account, or a `resetId` when the student must first choose their own password. */
export async function loginService(input: {
  signInName: string;
  password: string;
}): Promise<{ user: User } | { resetId: string }> {
  const user = await findUserBySignInName(input.signInName);
  if (!user) throw new UnauthorizedError("INVALID_CREDENTIALS");
  if (user.provider === "google") throw new UnauthorizedError("USE_GOOGLE_SIGNIN");
  if (user.temporaryPasswordExpires) return exchangeTemporaryPassword(user, input.password);
  if (!user.verified && !isDevelopment()) {
    throw new UnauthorizedError("EMAIL_NOT_VERIFIED");
  }
  if (!user.password) throw new UnauthorizedError("INVALID_CREDENTIALS");

  const isMatch = await bcrypt.compare(input.password, user.password);
  if (!isMatch) throw new UnauthorizedError("INVALID_CREDENTIALS");
  assertNotStopped(user);

  // The old bootstrap script shipped a publicly known super-admin password.
  // Reject it even on databases where that account was created before the
  // fixed seed existed, until the owner resets the password.
  if (user.role === "super_admin") {
    const isLegacyDefault = await bcrypt.compare("superadmin123", user.password);
    if (isLegacyDefault) {
      throw new UnauthorizedError(
        "This legacy default password is disabled. Please reset your password."
      );
    }
  }

  return { user };
}

// ─── Remembered / 1-Click Login ────────────────────────────────────────────────

/**
 * 1-click sign-in for an account remembered on this browser. The caller must
 * present the httpOnly remember token issued at a real sign-in; knowing the
 * email or user id alone is not enough.
 */
export async function rememberedLoginService(userId: number, rememberToken: string | undefined): Promise<User> {
  if (!rememberToken) throw new UnauthorizedError("REMEMBERED_SESSION_EXPIRED");

  const user = await findUserById(userId);
  if (!user || !verifyRememberToken(rememberToken, user)) {
    throw new UnauthorizedError("REMEMBERED_SESSION_EXPIRED");
  }
  assertNotStopped(user);

  if (!user.verified && !isDevelopment()) {
    throw new UnauthorizedError("EMAIL_NOT_VERIFIED");
  }

  return user;
}

// ─── User management ──────────────────────────────────────────────────────────

export async function registerStudentService(input: {
  name: string;
  email: string;
  password: string;
  createdBy?: number;
}): Promise<User> {
  return createManualUser({
    name: input.name,
    email: input.email,
    password: input.password,
    role: "student",
    verified: true,
    createdBy: input.createdBy ?? null,
  });
}
