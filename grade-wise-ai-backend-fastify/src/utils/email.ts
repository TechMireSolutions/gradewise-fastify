import nodemailer from "nodemailer";
import { frontendOrigins, LOCAL_FRONTEND_URL } from "../config/env.js";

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
  });
}

/** One heading, one sentence and one button linking to the web app. */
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

  await createTransport().sendMail({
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
  });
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
