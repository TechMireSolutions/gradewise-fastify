import { and, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { instituteInvitations, institutes } from "../../db/schema.js";
import { generateOneTimeToken, hashOneTimeToken } from "../../utils/crypto.js";
import { getLimits } from "../config/site-settings.js";
import { sendStaffInvitationEmail } from "../../utils/email.js";

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Emails someone the link for joining an institute's staff. The link is made here and only its
 * hash is kept, so whoever sent the invitation cannot use it. Does nothing once it was
 * accepted or withdrawn.
 */
export async function sendStaffInvitation(invitationId: number): Promise<void> {
  const [invitation] = await db
    .select({
      email: instituteInvitations.email,
      name: instituteInvitations.name,
      role: instituteInvitations.role,
      instituteName: institutes.name,
    })
    .from(instituteInvitations)
    .innerJoin(institutes, eq(institutes.id, instituteInvitations.instituteId))
    .where(eq(instituteInvitations.id, invitationId))
    .limit(1);
  if (!invitation) return;

  const token = generateOneTimeToken();
  const { invitationDays } = await getLimits();
  const tokenHash = hashOneTimeToken(token);
  await db
    .update(instituteInvitations)
    .set({ tokenHash, expiresAt: new Date(Date.now() + invitationDays * DAY_MS) })
    .where(eq(instituteInvitations.id, invitationId));

  await sendStaffInvitationEmail(invitation, token);

  // Matching the hash leaves an invitation alone that was sent again meanwhile.
  await db
    .update(instituteInvitations)
    .set({ sentAt: new Date() })
    .where(and(eq(instituteInvitations.id, invitationId), eq(instituteInvitations.tokenHash, tokenHash)));
}
