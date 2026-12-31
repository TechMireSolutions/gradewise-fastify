import { beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.hoisted(() => vi.fn());
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }));

import { sendInvitationEmail, sendPasswordResetEmail, sendVerificationEmail } from "./email.js";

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
