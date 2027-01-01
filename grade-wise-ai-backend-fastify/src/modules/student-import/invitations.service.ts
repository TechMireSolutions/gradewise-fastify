import { and, eq, isNull } from "drizzle-orm";
import { db } from "../../db/index.js";
import { users } from "../../db/schema.js";
import { generateOneTimeToken, hashOneTimeToken } from "../../utils/crypto.js";
import { getLimits } from "../config/site-settings.js";
import { sendInvitationEmail } from "../../utils/email.js";
import { isAwaitingInvitedStudent } from "../auth/user-accounts.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Emails one student the link for choosing a password. Does nothing when the
 * student has done so meanwhile, was stopped, or was given a temporary password.
 */
export async function sendInvitation(studentId: number): Promise<void> {
  const token = generateOneTimeToken();
  const { invitationDays } = await getLimits();
  const resetToken = hashOneTimeToken(token);
  const [student] = await db
    .update(users)
    .set({ resetToken, resetTokenExpires: new Date(Date.now() + invitationDays * DAY_MS), updatedAt: new Date() })
    .where(and(eq(users.id, studentId), isAwaitingInvitedStudent, isNull(users.stoppedAt)))
    .returning({ name: users.name, email: users.email });
  if (!student?.email) return;

  await sendInvitationEmail(student.email, student.name, token);

  // Matching the token leaves an account alone that changed while the email was being sent.
  await db
    .update(users)
    .set({ inviteSentAt: new Date() })
    .where(and(eq(users.id, studentId), eq(users.resetToken, resetToken)));
}
