import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { sendMail, verify } = vi.hoisted(() => ({ sendMail: vi.fn(), verify: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail, verify }) } }));

import { getEmailStatus, sendInvitationEmail, sendPasswordResetEmail, sendVerificationEmail } from "./email.js";

describe("account emails", () => {
  beforeEach(() => sendMail.mockReset());

  it("never lets a name add markup or a clickable link", async () => {
    const name = `<a href="https://evil.com">Claim prize</a> evil.com`;
    await sendVerificationEmail("a@example.com", name, "token");
    await sendPasswordResetEmail("a@example.com", name, "token");
    await sendInvitationEmail("a@example.com", name, "token");

    for (const [mail] of sendMail.mock.calls) {
      expect(mail.html).not.toContain("<a href=\"https://evil");
      expect(mail.html).not.toContain("evil.com");
      expect(mail.html).toContain("&lt;a href=");
    }
    expect(sendMail).toHaveBeenCalledTimes(3);
  });

  it("leaves ordinary names readable in any language", async () => {
    await sendVerificationEmail("a@example.com", "Dr. عائشہ O'Neil", "token");
    expect(sendMail.mock.calls[0]?.[0].html).toContain("Dr. عائشہ O&#39;Neil");
  });
});

describe("email problems", () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const failure = (code: string, message: string) => Object.assign(new Error(message), { code });

  beforeEach(() => {
    sendMail.mockReset();
    verify.mockReset();
    log.mockClear();
    vi.stubEnv("EMAIL_USER", "sender@example.com");
    vi.stubEnv("EMAIL_PASS", "the-app-password");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("logs why an email was not sent, without the address or the link, and still throws", async () => {
    sendMail.mockRejectedValueOnce(failure("EENVELOPE", "550 <student@example.com>: mailbox unavailable"));
    await expect(sendPasswordResetEmail("student@example.com", "Sara", "secret-token")).rejects.toThrow("550");

    const logged = String(log.mock.calls[0]?.[0]);
    expect(logged).toContain("Reset your GradeWise AI password");
    expect(logged).toContain("EENVELOPE");
    expect(logged).toContain("mailbox unavailable");
    expect(logged).not.toMatch(/student@example|secret-token|the-app-password/);
  });

  it("says when the settings are missing, without trying to sign in", () => {
    vi.stubEnv("EMAIL_PASS", "");
    expect(getEmailStatus()).toBe("missing");
    expect(verify).not.toHaveBeenCalled();
  });

  it("never waits for the mail account, and asks it at most every ten minutes", async () => {
    const start = Date.now();
    const minutes = (count: number) => start + count * 60_000;

    verify.mockRejectedValueOnce(failure("EAUTH", "535 Username and Password not accepted"));
    expect(getEmailStatus(start)).toBe("checking");
    await vi.waitFor(() => expect(getEmailStatus(start)).toBe("refused"));
    expect(getEmailStatus(minutes(9))).toBe("refused");
    expect(verify).toHaveBeenCalledTimes(1);

    verify.mockRejectedValueOnce(failure("ETIMEDOUT", "Connection timeout"));
    getEmailStatus(minutes(10));
    await vi.waitFor(() => expect(getEmailStatus(minutes(10))).toBe("unreachable"));

    verify.mockResolvedValueOnce(true);
    getEmailStatus(minutes(20));
    await vi.waitFor(() => expect(getEmailStatus(minutes(20))).toBe("working"));
    expect(verify).toHaveBeenCalledTimes(3);
  });
});
