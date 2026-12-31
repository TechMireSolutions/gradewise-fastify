import { db, users } from "../../db/index.js";
import { eq } from "drizzle-orm";
import type { User } from "../../db/schema.js";
import { hashPassword } from "../../utils/credentials.js";
import { findUserByEmail } from "./user-accounts.js";
import { NotFoundError, AppError } from "../../utils/errors.js";
import { sendPasswordResetEmail, sendVerificationEmail } from "../../utils/email.js";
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

/** Sends a new link, which replaces the old one. Does nothing for unknown, verified or Google accounts. */
export async function resendVerificationService(email: string): Promise<{ sent: boolean }> {
  const user = await findUserByEmail(email);
  if (!user || user.verified || user.provider === "google") return { sent: false };

  const verificationToken = generateOneTimeToken();
  await db
    .update(users)
    .set({ verificationToken: hashOneTimeToken(verificationToken), updatedAt: new Date() })
    .where(eq(users.id, user.id));

  await sendVerificationEmail(user.email, user.name, verificationToken);
  return { sent: true };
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

  const hashed = await hashPassword(newPassword);
  await db
    .update(users)
    .set({ password: hashed, resetToken: null, resetTokenExpires: null, updatedAt: new Date() })
    .where(eq(users.id, user.id));
}
