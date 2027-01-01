import nodemailer from "nodemailer";
import { frontendOrigins, LOCAL_FRONTEND_URL } from "../config/env.js";
import { getLimits, getSiteName } from "../modules/config/site-settings.js";
import { getMailAccount, type MailAccount } from "../modules/config/mail-account.js";
import { errorMessage } from "./errors.js";

const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Makes a user-chosen name safe inside our emails. Anyone can sign up with
 * someone else's address, so a name must not add markup, and the zero-width
 * spaces stop mail apps from turning "evil.com" into a clickable link.
 */
function safeEmailName(name: string): string {
  return name
    .replace(/[&<>"']/g, (char) => HTML_ENTITIES[char] ?? "")
    .replace(/([.:/@])(?=\S)/g, "$1&#8203;");
}

type Login = Pick<MailAccount, "address" | "password">;

function createTransport({ address, password }: Login) {
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user: address, pass: password },
    // Without these, a blocked port keeps the person waiting for two minutes.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

const errorCodeOf = (err: unknown): string =>
  err instanceof Error && "code" in err ? String(err.code) : "unknown";

/** Writes down why the mail account failed. Its replies may repeat an address, which is left out. */
function logEmailFailure(what: string, err: unknown): void {
  const reason = errorMessage(err).replace(/[^\s<>"'(),;:]+@[^\s<>"'(),;:]+/g, "[address]");
  console.error(`[Email] ${what} (${errorCodeOf(err)}): ${reason}`);
}

// ─── Status ───────────────────────────────────────────────────────────────────

/** `refused`: the mail account does not accept the login. `unreachable`: no connection to it. */
export type EmailStatus = "checking" | "working" | "missing" | "refused" | "unreachable";

const STATUS_TTL_MS = 10 * 60 * 1000;
/** The last check, and the login it was for: after a change, the old answer means nothing. */
let lastCheck: (Login & { status: EmailStatus; at: number }) | null = null;

const isCheckOf = ({ address, password }: Login) => lastCheck?.address === address && lastCheck.password === password;

/** Tries the login, without sending anything. */
export async function checkMailAccount({ address, password }: Login, now = Date.now()): Promise<EmailStatus> {
  const previous = isCheckOf({ address, password }) ? lastCheck?.status : undefined;
  const check = { address, password, status: previous ?? "checking", at: now };
  lastCheck = check;
  try {
    await createTransport(check).verify();
    check.status = "working";
  } catch (err) {
    check.status = errorCodeOf(err) === "EAUTH" ? "refused" : "unreachable";
    logEmailFailure("The mail account could not be used", err);
  }
  return check.status;
}

/**
 * Whether the mail account accepts our login. Anyone can ask for the health of the server, so this
 * never waits for Gmail: it answers with the last check and starts a new one at most every ten minutes.
 */
export async function getEmailStatus(now = Date.now()): Promise<EmailStatus> {
  let account: MailAccount | null;
  try {
    account = await getMailAccount();
  } catch {
    return "checking"; // The database does not answer, which the health report says itself.
  }
  if (!account) return "missing";
  if (!lastCheck || !isCheckOf(account) || now - lastCheck.at >= STATUS_TTL_MS) void checkMailAccount(account, now);
  return lastCheck?.status ?? "checking";
}

// ─── Emails ───────────────────────────────────────────────────────────────────

const inWords = (count: number, unit: "day" | "hour") => `${count} ${unit}${count === 1 ? "" : "s"}`;

/** One heading, one sentence and one button linking to the web app. Logs a failure, then throws it. */
async function sendLinkEmail(
  to: string,
  content: {
    subject: string;
    heading: string;
    intro: string;
    path: string;
    button: string;
    note: string;
  }
): Promise<void> {
  const url = `${frontendOrigins()[0] ?? LOCAL_FRONTEND_URL}${content.path}`;

  const message = {
    to,
    subject: content.subject,
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#4f46e5">${content.heading}</h2>
        <p>${content.intro}</p>
        <a href="${url}"
           style="display:inline-block;padding:12px 24px;background:#4f46e5;color:#fff;
                  border-radius:8px;text-decoration:none;font-weight:600;margin:16px 0">
          ${content.button}
        </a>
        <p style="color:#6b7280;font-size:14px">
          Or copy this link: <a href="${url}">${url}</a>
        </p>
        <p style="color:#6b7280;font-size:12px">${content.note}</p>
      </div>
    `,
  };

  try {
    const account = await getMailAccount();
    if (!account) throw new Error("No mail account is set up");
    await createTransport(account).sendMail({ ...message, from: { name: await getSiteName(), address: account.address } });
  } catch (err) {
    logEmailFailure(`Could not send "${content.subject}"`, err);
    throw err;
  }
}

export async function sendVerificationEmail(email: string, name: string, token: string): Promise<void> {
  const siteName = await getSiteName();
  return sendLinkEmail(email, {
    subject: `Verify your ${siteName} account`,
    heading: `Welcome to ${safeEmailName(siteName)}, ${safeEmailName(name)}!`,
    intro: "Click the button below to verify your email address.",
    path: `/verify-email?token=${token}`,
    button: "Verify Email",
    note: "This link can be used once. If you didn't create this account, ignore this email.",
  });
}

export async function sendInvitationEmail(email: string, name: string, resetId: string): Promise<void> {
  const { invitationDays } = await getLimits();
  const siteName = await getSiteName();
  return sendLinkEmail(email, {
    subject: `Your ${siteName} account is ready`,
    heading: `Welcome to ${safeEmailName(siteName)}, ${safeEmailName(name)}!`,
    intro: "Your instructor created an account for you. Click below to choose your password.",
    path: `/reset-password/${resetId}`,
    button: "Choose Password",
    note: `This link can be used once and expires in ${inWords(invitationDays, "day")}. After that, use “Forgot password” on the sign-in page. If you don't know why you received this, ignore this email.`,
  });
}

const STAFF_ROLE_TEXT: Record<string, string> = {
  owner: "its owner",
  admin: "an administrator",
  teacher: "a teacher",
};

export async function sendStaffInvitationEmail(
  { email, name, role, instituteName }: { email: string; name: string; role: string; instituteName: string },
  token: string
): Promise<void> {
  const institute = safeEmailName(instituteName);
  const { invitationDays } = await getLimits();
  const siteName = await getSiteName();
  return sendLinkEmail(email, {
    subject: `You are invited to join an institute on ${siteName}`,
    heading: `Join ${institute} on ${safeEmailName(siteName)}`,
    intro: `Hi ${safeEmailName(name)}, ${institute} invites you to join as ${STAFF_ROLE_TEXT[role] ?? "a member of staff"}.`,
    path: `/institute-invitation/${token}`,
    button: "Join",
    note: `This link can be used once and expires in ${inWords(invitationDays, "day")}. Do not forward it. If you don't know this institute, ignore this email.`,
  });
}

export async function sendPasswordResetEmail(email: string, name: string, resetId: string): Promise<void> {
  const { resetLinkHours } = await getLimits();
  const siteName = await getSiteName();
  return sendLinkEmail(email, {
    subject: `Reset your ${siteName} password`,
    heading: "Password Reset Request",
    intro: `Hi ${safeEmailName(name)}, click below to set a new password.`,
    path: `/reset-password/${resetId}`,
    button: "Reset Password",
    note: `This link expires in ${inWords(resetLinkHours, "hour")}. If you didn't request this, ignore this email.`,
  });
}

export async function sendTestEmail(email: string): Promise<void> {
  const siteName = await getSiteName();
  return sendLinkEmail(email, {
    subject: `${siteName} can send emails`,
    heading: "Email is working",
    intro: "You asked for this test on the Settings page. Sign-up, password reset and invitation emails are sent from the same address.",
    path: "/admin/settings",
    button: "Open Settings",
    note: "You can delete this email.",
  });
}
