import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../modules/config/config-cache.js", () => ({ getConfigs: async () => ({}), invalidateConfigCache: () => {} }));

const { sendMail, verify } = vi.hoisted(() => ({ sendMail: vi.fn(), verify: vi.fn() }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail, verify }) } }));

const getMailAccount = vi.hoisted(() => vi.fn());
vi.mock("../modules/config/mail-account.js", () => ({ getMailAccount }));

import { checkMailAccount, getEmailStatus, sendInvitationEmail, sendPasswordResetEmail, sendVerificationEmail } from "./email.js";

describe("account emails", () => {
  beforeEach(() => {
    sendMail.mockReset();
    getMailAccount.mockResolvedValue({ address: "sender@example.com", password: "the-app-password" });
  });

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
    getMailAccount.mockResolvedValue({ address: "sender@example.com", password: "the-app-password" });
  });

  it("logs why an email was not sent, without the address or the link, and still throws", async () => {
    sendMail.mockRejectedValueOnce(failure("EENVELOPE", "550 <student@example.com>: mailbox unavailable"));
    await expect(sendPasswordResetEmail("student@example.com", "Sara", "secret-token")).rejects.toThrow("550");

    const logged = String(log.mock.calls[0]?.[0]);
    expect(logged).toContain("Reset your Gradewise AI password");
    expect(logged).toContain("EENVELOPE");
    expect(logged).toContain("mailbox unavailable");
    expect(logged).not.toMatch(/student@example|secret-token|the-app-password/);
  });

  it("says when the settings are missing, without trying to sign in", async () => {
    getMailAccount.mockResolvedValue(null);
    expect(await getEmailStatus()).toBe("missing");
    expect(verify).not.toHaveBeenCalled();
  });

  it("never waits for the mail account, and asks it at most every ten minutes", async () => {
    const start = Date.now();
    const minutes = (count: number) => start + count * 60_000;

    verify.mockRejectedValueOnce(failure("EAUTH", "535 Username and Password not accepted"));
    expect(await getEmailStatus(start)).toBe("checking");
    await vi.waitFor(async () => expect(await getEmailStatus(start)).toBe("refused"));
    expect(await getEmailStatus(minutes(9))).toBe("refused");
    expect(verify).toHaveBeenCalledTimes(1);

    verify.mockRejectedValueOnce(failure("ETIMEDOUT", "Connection timeout"));
    await getEmailStatus(minutes(10));
    await vi.waitFor(async () => expect(await getEmailStatus(minutes(10))).toBe("unreachable"));

    verify.mockResolvedValueOnce(true);
    await getEmailStatus(minutes(20));
    await vi.waitFor(async () => expect(await getEmailStatus(minutes(20))).toBe("working"));
    expect(verify).toHaveBeenCalledTimes(3);
  });

  it("forgets the old answer when the account changes", async () => {
    verify.mockRejectedValueOnce(failure("EAUTH", "535 not accepted"));
    expect(await checkMailAccount({ address: "new@example.com", password: "wrong" })).toBe("refused");

    verify.mockResolvedValue(true);
    expect(await getEmailStatus()).toBe("checking");
    await vi.waitFor(async () => expect(await getEmailStatus()).toBe("working"));
  });
});
