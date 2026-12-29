import bcrypt from "bcryptjs";
import { db, users, questionBlocks, assessments, enrollments } from "../../db/index.js";
import { eq, or, and, desc, exists } from "drizzle-orm";
import type { NewUser, User } from "../../db/schema.js";
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
} from "../../utils/errors.js";
import { verifyRememberToken } from "../../utils/remember-token.js";
import { sendVerificationEmail, sendPasswordResetEmail } from "../../utils/email.js";
import {
  generateOneTimeToken,
  hashOneTimeToken,
  verifyGoogleIdToken,
} from "../../utils/crypto.js";
import { canChangeUserRole } from "../../constants/roles.js";

const isDev = process.env["NODE_ENV"] === "development";

// ─── User queries ─────────────────────────────────────────────────────────────

export async function findUserByEmail(email: string): Promise<User | undefined> {
  const result = await db
    .select()
    .from(users)
    .where(eq(users.email, email.toLowerCase().trim()))
    .limit(1);
  return result[0];
}

export async function findUserById(id: number): Promise<User | undefined> {
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function getAllUsers(): Promise<Omit<User, "password" | "verificationToken" | "resetToken">[]> {
  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      verified: users.verified,
      provider: users.provider,
      uid: users.uid,
      resetTokenExpires: users.resetTokenExpires,
      createdBy: users.createdBy,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .orderBy(users.createdAt);
}

export async function getRegisteredStudentsService(requesterId: number, requesterRole: string) {
  const isAdmin = ["admin", "super_admin"].includes(requesterRole);
  const enrolledInInstructorAssessment = exists(
    db
      .select({ id: enrollments.id })
      .from(enrollments)
      .innerJoin(assessments, eq(enrollments.assessmentId, assessments.id))
      .where(
        and(
          eq(enrollments.studentId, users.id),
          eq(assessments.instructorId, requesterId)
        )
      )
  );
  const whereClause = isAdmin
    ? eq(users.role, "student")
    : and(
        eq(users.role, "student"),
        or(eq(users.createdBy, requesterId), enrolledInInstructorAssessment)
      );

  return db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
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
  const existing = await findUserByEmail(input.email);
  if (existing) throw new ConflictError("USER_EXISTS");

  const hashedPassword = await bcrypt.hash(input.password, 12);
  const verificationToken = generateOneTimeToken();

  const [newUser] = await db
    .insert(users)
    .values({
      name: input.name.trim(),
      email: input.email.toLowerCase().trim(),
      password: hashedPassword,
      role: "student",
      verified: isDev,
      verificationToken: isDev ? null : hashOneTimeToken(verificationToken),
      provider: "manual",
    } satisfies Omit<NewUser, "id" | "createdAt" | "updatedAt">)
    .returning();

  if (!newUser) throw new AppError("CREATE_FAILED", "Failed to create user", 500);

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

export async function googleAuthService(input: {
  idToken: string;
}): Promise<User> {
  const verified = await verifyGoogleIdToken(input.idToken);
  const normalizedEmail = verified.email.toLowerCase().trim();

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
    if (!user.verified) {
      const [updated] = await db
        .update(users)
        .set({ verified: true, updatedAt: new Date() })
        .where(eq(users.id, user.id))
        .returning();
      if (updated) user = updated;
    }
  }
  return user;
}

// ─── Login ────────────────────────────────────────────────────────────────────

export async function loginService(input: {
  email: string;
  password: string;
}): Promise<User> {
  const user = await findUserByEmail(input.email);
  if (!user) throw new UnauthorizedError("INVALID_CREDENTIALS");
  if (user.provider === "google") throw new UnauthorizedError("USE_GOOGLE_SIGNIN");
  if (!user.verified && !isDev) {
    throw new UnauthorizedError("EMAIL_NOT_VERIFIED");
  }
  if (!user.password) throw new UnauthorizedError("INVALID_CREDENTIALS");

  const isMatch = await bcrypt.compare(input.password, user.password);
  if (!isMatch) throw new UnauthorizedError("INVALID_CREDENTIALS");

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

  return user;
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

  if (!user.verified && !isDev) {
    throw new UnauthorizedError("EMAIL_NOT_VERIFIED");
  }

  return user;
}

// ─── Email verification ───────────────────────────────────────────────────────

export async function verifyEmailService(token: string): Promise<{
  status: "already_verified" | "just_verified" | "invalid_token";
  user?: Partial<User>;
}> {
  const result = await db
    .select()
    .from(users)
    .where(eq(users.verificationToken, hashOneTimeToken(token)))
    .limit(1);

  const user = result[0];
  if (!user) return { status: "invalid_token" };
  if (user.verified) return { status: "already_verified", user: { id: user.id, email: user.email } };

  await db
    .update(users)
    .set({ verified: true, verificationToken: null, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  return { status: "just_verified", user: { id: user.id, email: user.email } };
}

// ─── Password reset ───────────────────────────────────────────────────────────

export async function forgotPasswordService(email: string): Promise<{ sent: boolean }> {
  const user = await findUserByEmail(email);
  if (!user || user.provider === "google") return { sent: false };

  const resetToken = generateOneTimeToken();
  const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await db
    .update(users)
    .set({ resetToken: hashOneTimeToken(resetToken), resetTokenExpires: expires, updatedAt: new Date() })
    .where(eq(users.id, user.id));

  try {
    await sendPasswordResetEmail(email, user.name, resetToken);
    return { sent: true };
  } catch {
    return { sent: false };
  }
}

export async function changePasswordService(
  resetId: string,
  newPassword: string
): Promise<void> {
  const result = await db
    .select()
    .from(users)
    .where(eq(users.resetToken, hashOneTimeToken(resetId)))
    .limit(1);

  const user = result[0];
  if (!user) throw new NotFoundError("Reset token");
  if (!user.resetTokenExpires || user.resetTokenExpires < new Date()) {
    throw new AppError("TOKEN_EXPIRED", "Reset link has expired. Request a new one.", 400);
  }

  const hashed = await bcrypt.hash(newPassword, 12);
  await db
    .update(users)
    .set({ password: hashed, resetToken: null, resetTokenExpires: null, updatedAt: new Date() })
    .where(eq(users.id, user.id));
}

// ─── User management ──────────────────────────────────────────────────────────

export async function registerStudentService(input: {
  name: string;
  email: string;
  password: string;
  createdBy?: number;
}): Promise<User> {
  const existing = await findUserByEmail(input.email);
  if (existing) throw new ConflictError("USER_EXISTS");

  const hashedPassword = await bcrypt.hash(input.password, 12);
  const [newUser] = await db
    .insert(users)
    .values({
      name: input.name.trim(),
      email: input.email.toLowerCase().trim(),
      password: hashedPassword,
      role: "student",
      verified: true,
      provider: "manual",
      createdBy: input.createdBy ?? null,
    })
    .returning();

  if (!newUser) throw new AppError("CREATE_FAILED", "Failed to create student", 500);
  return newUser;
}

export async function changeRoleService(
  userId: number,
  newRole: string,
  requesterId: number,
  requesterRole: string
): Promise<User> {
  if (userId === requesterId) {
    throw new AppError("SELF_ROLE_CHANGE", "Cannot change your own role", 400);
  }

  const [target] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!target) throw new NotFoundError("User");
  if (!canChangeUserRole(requesterRole, target.role, newRole)) {
    throw new ForbiddenError("You do not have permission to change this user's role");
  }

  const [updated] = await db
    .update(users)
    .set({ role: newRole as User["role"], updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning();

  if (!updated) throw new NotFoundError("User");
  return updated;
}

export async function removeUserService(userId: number, requesterId: number): Promise<void> {
  if (userId === requesterId) {
    throw new AppError("SELF_DELETE", "Cannot delete your own account", 400);
  }
  // Detach question blocks created by this user before delete so the
  // question_blocks_created_by FK cannot block removal (blocks stay with
  // their assessment; only creator attribution is cleared).
  await db
    .update(questionBlocks)
    .set({ createdBy: null })
    .where(eq(questionBlocks.createdBy, userId));

  const result = await db.delete(users).where(eq(users.id, userId)).returning();
  if (result.length === 0) throw new NotFoundError("User");
}
