import nodemailer from "nodemailer";
import { frontendOrigins, LOCAL_FRONTEND_URL } from "../config/env.js";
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

function createTransport() {
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env["EMAIL_USER"],
      pass: process.env["EMAIL_PASS"],
    },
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
let lastStatus: EmailStatus = "checking";
let checkedAt = 0;

async function checkLogin(): Promise<void> {
  try {
    await createTransport().verify();
    lastStatus = "working";
  } catch (err) {
    lastStatus = errorCodeOf(err) === "EAUTH" ? "refused" : "unreachable";
    logEmailFailure("The mail account could not be used", err);
  }
}

/**
 * Whether the mail account accepts our login. Anyone can ask for the health of the server, so this
 * never waits: it answers with the last check and starts a new one at most every ten minutes.
 */
export function getEmailStatus(now = Date.now()): EmailStatus {
  if (!process.env["EMAIL_USER"] || !process.env["EMAIL_PASS"]) return "missing";
  if (now - checkedAt >= STATUS_TTL_MS) {
    checkedAt = now;
    void checkLogin();
  }
  return lastStatus;
}

// ─── Emails ───────────────────────────────────────────────────────────────────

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
    from: `"GradeWise AI" <${process.env["EMAIL_USER"]}>`,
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
    await createTransport().sendMail(message);
  } catch (err) {
    logEmailFailure(`Could not send "${content.subject}"`, err);
    throw err;
  }
}

export function sendVerificationEmail(email: string, name: string, token: string): Promise<void> {
  return sendLinkEmail(email, {
    subject: "Verify your GradeWise AI account",
    heading: `Welcome to GradeWise AI, ${safeEmailName(name)}!`,
    intro: "Click the button below to verify your email address.",
    path: `/verify-email?token=${token}`,
    button: "Verify Email",
    note: "This link can be used once. If you didn't create this account, ignore this email.",
  });
}

export function sendInvitationEmail(email: string, name: string, resetId: string): Promise<void> {
  return sendLinkEmail(email, {
    subject: "Your GradeWise AI account is ready",
    heading: `Welcome to GradeWise AI, ${safeEmailName(name)}!`,
    intro: "Your instructor created an account for you. Click below to choose your password.",
    path: `/reset-password/${resetId}`,
    button: "Choose Password",
    note: "This link can be used once and expires in 7 days. After that, use “Forgot password” on the sign-in page. If you don't know why you received this, ignore this email.",
  });
}

const STAFF_ROLE_TEXT: Record<string, string> = {
  owner: "its owner",
  admin: "an administrator",
  teacher: "a teacher",
};

export function sendStaffInvitationEmail(
  { email, name, role, instituteName }: { email: string; name: string; role: string; instituteName: string },
  token: string
): Promise<void> {
  const institute = safeEmailName(instituteName);
  return sendLinkEmail(email, {
    subject: "You are invited to join an institute on GradeWise AI",
    heading: `Join ${institute} on GradeWise AI`,
    intro: `Hi ${safeEmailName(name)}, ${institute} invites you to join as ${STAFF_ROLE_TEXT[role] ?? "a member of staff"}.`,
    path: `/institute-invitation/${token}`,
    button: "Join",
    note: "This link can be used once and expires in 7 days. Do not forward it. If you don't know this institute, ignore this email.",
  });
}

export function sendPasswordResetEmail(email: string, name: string, resetId: string): Promise<void> {
  return sendLinkEmail(email, {
    subject: "Reset your GradeWise AI password",
    heading: "Password Reset Request",
    intro: `Hi ${safeEmailName(name)}, click below to set a new password.`,
    path: `/reset-password/${resetId}`,
    button: "Reset Password",
    note: "This link expires in 1 hour. If you didn't request this, ignore this email.",
  });
}
