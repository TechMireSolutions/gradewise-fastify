import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "../../db/index.js";
import { decryptSecret, encryptSecret } from "../../utils/crypto.js";

const mocks = vi.hoisted(() => ({
  saveConfigs: vi.fn(),
  checkMailAccount: vi.fn(),
  sendTestEmail: vi.fn(),
  getEmailStatus: vi.fn(async () => "working"),
}));
vi.mock("./config-store.js", () => ({ saveConfigs: mocks.saveConfigs }));
vi.mock("../../utils/email.js", () => mocks);

import { getEmailSettings, saveEmailAccount, sendTestEmailTo } from "./email-settings.service.js";
import { getMailAccount } from "./mail-account.js";

const savedRows = (rows: Array<{ key: string; value: string }>) =>
  vi.spyOn(db, "select").mockReturnValue({ from: () => ({ where: async () => rows }) } as never);

beforeEach(() => {
  vi.stubEnv("ENCRYPTION_KEY", "test-key");
  vi.stubEnv("EMAIL_USER", "server@gmail.com");
  vi.stubEnv("EMAIL_PASS", "server-password");
  for (const mock of [mocks.saveConfigs, mocks.checkMailAccount, mocks.sendTestEmail]) mock.mockReset();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the mail account", () => {
  const rows = () => [
    { key: "EMAIL_USER", value: "saved@gmail.com" },
    { key: "EMAIL_PASS", value: encryptSecret("abcdefghijklmnop") },
  ];

  it("uses the saved account before the one of the server", async () => {
    savedRows(rows());
    expect(await getMailAccount()).toEqual({ address: "saved@gmail.com", password: "abcdefghijklmnop", source: "saved" });
  });

  it("falls back to the server's account when none is saved, it was removed or it cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const unreadable = rows();
    const removed = rows().map(({ key }) => ({ key, value: "" }));
    vi.stubEnv("ENCRYPTION_KEY", "another-key");
    for (const stored of [[], removed, unreadable]) {
      savedRows(stored);
      expect((await getMailAccount())?.source).toBe("server");
    }
    vi.stubEnv("EMAIL_PASS", "");
    savedRows([]);
    expect(await getMailAccount()).toBeNull();
  });

  it("never returns the password", async () => {
    savedRows(rows());
    expect(await getEmailSettings()).toEqual({ address: "saved@gmail.com", source: "saved", status: "working" });
  });
});

describe("saving the mail account", () => {
  const input = { address: "new@gmail.com", appPassword: "abcdefghijklmnop" };

  it("stores the password encrypted and keeps both out of the log", async () => {
    savedRows([]);
    mocks.checkMailAccount.mockResolvedValue("working");
    await saveEmailAccount(input, 4);

    const [settings, actorId, activity] = mocks.saveConfigs.mock.calls[0]!;
    expect(settings[0]).toEqual({ key: "EMAIL_USER", value: "new@gmail.com" });
    expect(settings[1].value).toMatch(/^enc:/);
    expect(decryptSecret(settings[1].value)).toBe("abcdefghijklmnop");
    expect([actorId, activity]).toEqual([4, { action: "email_account_saved" }]);
  });

  it.each([
    ["refused", /Gmail did not accept/],
    ["unreachable", /could not connect/],
  ])("saves nothing when the login is %s", async (status, message) => {
    mocks.checkMailAccount.mockResolvedValue(status);
    await expect(saveEmailAccount(input, 4)).rejects.toThrow(message);
    expect(mocks.saveConfigs).not.toHaveBeenCalled();
  });
});

it("says when a test email was not sent", async () => {
  savedRows([]);
  mocks.sendTestEmail.mockRejectedValue(new Error("550"));
  await expect(sendTestEmailTo("owner@example.com")).rejects.toThrow("The test email was not sent");
});
