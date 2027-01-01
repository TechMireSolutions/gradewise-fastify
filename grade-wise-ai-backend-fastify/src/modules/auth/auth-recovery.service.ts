import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, users } from "../../db/index.js";
import type { User } from "../../db/schema.js";
import { hashPassword } from "../../utils/credentials.js";
import { awaitsFirstSignIn, findUserByEmail, NO_PENDING_SIGN_IN } from "./user-accounts.js";
import { NotFoundError, AppError } from "../../utils/errors.js";
import { sendPasswordResetEmail, sendVerificationEmail } from "../../utils/email.js";
import { getLimits } from "../config/site-settings.js";
import { hashOneTimeToken, generateOneTimeToken } from "../../utils/crypto.js";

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

/**
 * Sends a new link, which replaces the old one. A student who has no password of
 * their own gets the link for choosing one, which also verifies them. Does
 * nothing for unknown, verified or Google accounts.
 */
export async function resendVerificationService(email: string): Promise<{ sent: boolean }> {
  const user = await findUserByEmail(email);
  if (!user || user.verified || user.provider === "google") return { sent: false };
  if (awaitsFirstSignIn(user)) return forgotPasswordService(email);

  const verificationToken = generateOneTimeToken();
  await db
    .update(users)
    .set({ verificationToken: hashOneTimeToken(verificationToken), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await sendVerificationEmail(email, user.name, verificationToken);
  return { sent: true };
}

// ─── Password reset ───────────────────────────────────────────────────────────

/** Returns a new one-time token for setting a password. It replaces any earlier one. */
export async function issueResetToken(userId: number): Promise<string> {
  const resetToken = generateOneTimeToken();
  const { resetLinkHours } = await getLimits();
  await db
    .update(users)
    .set({
      resetToken: hashOneTimeToken(resetToken),
      resetTokenExpires: new Date(Date.now() + resetLinkHours * 60 * 60 * 1000),
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));
  return resetToken;
}

export async function forgotPasswordService(email: string): Promise<{ sent: boolean }> {
  const user = await findUserByEmail(email);
  if (!user || user.provider === "google") return { sent: false };

  const resetToken = await issueResetToken(user.id);

  try {
    await sendPasswordResetEmail(email, user.name, resetToken);
    return { sent: true };
  } catch {
    return { sent: false };
  }
}

/** Setting a password through a link also verifies the account: only its owner received the link. */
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

  if (user.temporaryPasswordExpires && user.password && (await bcrypt.compare(newPassword, user.password))) {
    throw new AppError("SAME_PASSWORD", "Choose a password different from the temporary one.", 400);
  }

  const hashed = await hashPassword(newPassword);
  await db
    .update(users)
    .set({ password: hashed, verified: true, ...NO_PENDING_SIGN_IN, updatedAt: new Date() })
    .where(eq(users.id, user.id));
}
