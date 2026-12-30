import nodemailer from "nodemailer";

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
export function safeEmailName(name: string): string {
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

export async function sendVerificationEmail(
  email: string,
  name: string,
  token: string
): Promise<void> {
  const frontendUrl = process.env["FRONTEND_URL"]?.split(",")[0] ?? "http://localhost:3000";
  const verifyUrl = `${frontendUrl}/verify-email?token=${token}`;

  const transporter = createTransport();
  await transporter.sendMail({
    from: `"GradeWise AI" <${process.env["EMAIL_USER"]}>`,
    to: email,
    subject: "Verify your GradeWise AI account",
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#4f46e5">Welcome to GradeWise AI, ${safeEmailName(name)}!</h2>
        <p>Click the button below to verify your email address.</p>
        <a href="${verifyUrl}"
           style="display:inline-block;padding:12px 24px;background:#4f46e5;color:#fff;
                  border-radius:8px;text-decoration:none;font-weight:600;margin:16px 0">
          Verify Email
        </a>
        <p style="color:#6b7280;font-size:14px">
          Or copy this link: <a href="${verifyUrl}">${verifyUrl}</a>
        </p>
        <p style="color:#6b7280;font-size:12px">This link can be used once. If you didn't create this account, ignore this email.</p>
      </div>
    `,
  });
}

export async function sendPasswordResetEmail(
  email: string,
  name: string,
  resetId: string
): Promise<void> {
  const frontendUrl = process.env["FRONTEND_URL"]?.split(",")[0] ?? "http://localhost:3000";
  const resetUrl = `${frontendUrl}/reset-password/${resetId}`;

  const transporter = createTransport();
  await transporter.sendMail({
    from: `"GradeWise AI" <${process.env["EMAIL_USER"]}>`,
    to: email,
    subject: "Reset your GradeWise AI password",
    html: `
      <div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto">
        <h2 style="color:#4f46e5">Password Reset Request</h2>
        <p>Hi ${safeEmailName(name)}, click below to set a new password.</p>
        <a href="${resetUrl}"
           style="display:inline-block;padding:12px 24px;background:#4f46e5;color:#fff;
                  border-radius:8px;text-decoration:none;font-weight:600;margin:16px 0">
          Reset Password
        </a>
        <p style="color:#6b7280;font-size:14px">
          Or copy this link: <a href="${resetUrl}">${resetUrl}</a>
        </p>
        <p style="color:#6b7280;font-size:12px">This link expires in 1 hour. If you didn't request this, ignore this email.</p>
      </div>
    `,
  });
}
