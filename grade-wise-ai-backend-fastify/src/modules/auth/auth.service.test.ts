import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../config/config-cache.js", () => ({ getConfigs: async () => ({}), invalidateConfigCache: () => {} }));
import bcrypt from "bcryptjs";
import { db } from "../../db/index.js";
import type { User } from "../../db/schema.js";
import { verifyGoogleIdToken } from "../../utils/crypto.js";
import { sendVerificationEmail } from "../../utils/email.js";
import { changePasswordService, googleAuthService, loginService, resendVerificationService, signupService } from "./auth.service.js";

vi.mock("../../utils/email.js", () => ({
  sendVerificationEmail: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
}));

vi.mock("../../utils/crypto.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../utils/crypto.js")>()),
  verifyGoogleIdToken: vi.fn(),
}));

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    name: "Test User",
    email: "test@example.com",
    password: null,
    role: "student",
    verified: true,
    verificationToken: null,
    provider: "manual",
    uid: null,
    resetToken: null,
    resetTokenExpires: null,
    temporaryPasswordExpires: null,
    stoppedAt: null,
    erasedAt: null,
    inviteSentAt: null,
    createdBy: null,
    registeredInstituteId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

function mockSelectUsers(rows: User[]): void {
  const limit = vi.fn().mockResolvedValue(rows);
  const where = vi.fn().mockReturnValue({ limit });
  const from = vi.fn().mockReturnValue({ where });
  vi.spyOn(db, "select").mockReturnValue({ from } as never);
}

function mockInsertUser(user: User): void {
  const returning = vi.fn().mockResolvedValue([user]);
  const values = vi.fn().mockReturnValue({ returning });
  vi.spyOn(db, "insert").mockReturnValue({ values } as never);
}

function mockDeleteUser(): ReturnType<typeof vi.fn> {
  const where = vi.fn().mockResolvedValue(undefined);
  vi.spyOn(db, "delete").mockReturnValue({ where } as never);
  return where;
}

describe("loginService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects an unverified user", async () => {
    mockSelectUsers([
      makeUser({
        verified: false,
        password: bcrypt.hashSync("ValidPassword123!", 4),
      }),
    ]);

    await expect(
      loginService({ signInName: "test@example.com", password: "ValidPassword123!" })
    ).rejects.toThrow("EMAIL_NOT_VERIFIED");
  });

  it("rejects password login for Google-provider accounts", async () => {
    mockSelectUsers([
      makeUser({
        provider: "google",
        password: bcrypt.hashSync("ValidPassword123!", 4),
      }),
    ]);

    await expect(
      loginService({ signInName: "test@example.com", password: "ValidPassword123!" })
    ).rejects.toThrow("USE_GOOGLE_SIGNIN");
  });

  it("rejects the legacy default super-admin password even if it matches", async () => {
    mockSelectUsers([
      makeUser({
        role: "super_admin",
        password: bcrypt.hashSync("superadmin123", 4),
      }),
    ]);

    await expect(
      loginService({ signInName: "super@example.com", password: "superadmin123" })
    ).rejects.toThrow("legacy default password");
  });

  it("accepts a super admin with a reset password", async () => {
    mockSelectUsers([
      makeUser({
        role: "super_admin",
        password: bcrypt.hashSync("NewSecurePassword123!", 4),
      }),
    ]);

    const result = await loginService({
      signInName: "super@example.com",
      password: "NewSecurePassword123!",
    });

    expect(result).toMatchObject({ user: { role: "super_admin" } });
  });
});

describe("a stopped account", () => {
  const stopped = { stoppedAt: new Date(), password: bcrypt.hashSync("ValidPassword123!", 4) };

  it("is refused, and says so only after the right password", async () => {
    mockSelectUsers([makeUser({ ...stopped, verified: true })]);
    const signIn = (password: string) => loginService({ signInName: "a@example.test", password });
    await expect(signIn("ValidPassword123!")).rejects.toThrow("ACCOUNT_STOPPED");
    await expect(signIn("WrongPassword123!")).rejects.toThrow("INVALID_CREDENTIALS");
  });

  it("gets no token for a temporary password", async () => {
    mockSelectUsers([makeUser({ ...stopped, temporaryPasswordExpires: new Date(Date.now() + 60_000) })]);
    await expect(
      loginService({ signInName: "a@example.test", password: "ValidPassword123!" })
    ).rejects.toThrow("ACCOUNT_STOPPED");
  });
});

describe("signing in with a temporary password", () => {
  const temporary = (overrides: Partial<User> = {}) =>
    makeUser({
      verified: false,
      password: bcrypt.hashSync("Kf7m-Qp3x-9Tnd", 4),
      temporaryPasswordExpires: new Date(Date.now() + 60_000),
      ...overrides,
    });
  const signIn = (password = "Kf7m-Qp3x-9Tnd") => loginService({ signInName: "test@example.com", password });
  const mockUpdate = () => {
    const set = vi.fn().mockReturnValue({ where: async () => undefined });
    vi.spyOn(db, "update").mockReturnValue({ set } as never);
    return set;
  };

  it("gives a one-time token to choose a password, never the account", async () => {
    mockSelectUsers([temporary()]);
    const set = mockUpdate();
    const result = await signIn();
    expect(result).toEqual({ resetId: expect.any(String) });
    expect(JSON.stringify(set.mock.calls)).not.toContain((result as { resetId: string }).resetId);
  });

  it.each([
    ["a wrong password", temporary(), "wrong", "INVALID_CREDENTIALS"],
    ["an expired one", temporary({ temporaryPasswordExpires: new Date(0) }), undefined, "TEMPORARY_PASSWORD_EXPIRED"],
    ["an account that became staff", temporary({ role: "instructor" }), undefined, "EMAIL_NOT_VERIFIED"],
  ])("refuses %s", async (_name, user, password, message) => {
    mockSelectUsers([user]);
    const set = mockUpdate();
    await expect(signIn(password)).rejects.toThrow(message);
    expect(set).not.toHaveBeenCalled();
  });

  it("does not let the student keep the temporary password", async () => {
    mockSelectUsers([temporary({ resetTokenExpires: new Date(Date.now() + 60_000) })]);
    const set = mockUpdate();
    await expect(changePasswordService("token", "Kf7m-Qp3x-9Tnd")).rejects.toMatchObject({ code: "SAME_PASSWORD" });
    await changePasswordService("token", "MyOwnPassword1!");
    expect(set).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ verified: true, resetToken: null, temporaryPasswordExpires: null })
    );
  });
});

describe("googleAuthService", () => {
  it("drops the password of an unverified signup so its creator cannot sign in later", async () => {
    vi.mocked(verifyGoogleIdToken).mockResolvedValue({
      uid: "google-uid",
      email: "test@example.com",
      name: "Real Owner",
    } as never);
    const squatted = makeUser({
      name: "Attacker",
      verified: false,
      password: bcrypt.hashSync("AttackerPassword1!", 4),
      verificationToken: "sha256:x",
      temporaryPasswordExpires: new Date(Date.now() + 60_000),
    });
    const limit = vi.fn().mockResolvedValueOnce([squatted]).mockResolvedValueOnce([]);
    vi.spyOn(db, "select").mockReturnValue({ from: () => ({ where: () => ({ limit }) }) } as never);
    const set = vi.fn((values: Partial<User>) => ({
      where: () => ({ returning: async () => [{ ...squatted, ...values }] }),
    }));
    vi.spyOn(db, "update").mockReturnValue({ set } as never);

    const user = await googleAuthService({ idToken: "token" });

    expect(user).toMatchObject({
      name: "Real Owner",
      verified: true,
      password: null,
      verificationToken: null,
      temporaryPasswordExpires: null,
      uid: "google-uid",
    });
    mockSelectUsers([user]);
    await expect(
      loginService({ signInName: "test@example.com", password: "AttackerPassword1!" })
    ).rejects.toThrow("INVALID_CREDENTIALS");
  });

  it("links someone again after the site moved to another Firebase project", async () => {
    vi.mocked(verifyGoogleIdToken).mockResolvedValue({ uid: "new-uid", email: "test@example.com", name: "Sara" } as never);
    const sara = makeUser({ provider: "google" });
    const signIn = (free: Array<{ id: number }>, account = sara) => {
      const limit = vi.fn().mockResolvedValueOnce([account]).mockResolvedValueOnce(free);
      vi.spyOn(db, "select").mockReturnValue({ from: () => ({ where: () => ({ limit }) }) } as never);
      vi.spyOn(db, "update").mockReturnValue({
        set: (values: Partial<User>) => ({ where: () => ({ returning: async () => [{ ...account, ...values }] }) }),
      } as never);
      return googleAuthService({ idToken: "token" });
    };
    expect(await signIn([])).toMatchObject({ id: sara.id, uid: "new-uid" });
    await expect(signIn([{ id: 99 }])).rejects.toThrow("GOOGLE_ACCOUNT_LINKED");
    await expect(signIn([], { ...sara, uid: "someone-else" })).rejects.toThrow("GOOGLE_ACCOUNT_LINKED");
  });
});

describe("signupService", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(sendVerificationEmail).mockReset();
  });

  it("sends the verification email in production", async () => {
    mockSelectUsers([]);
    const newUser = makeUser({ email: "new@example.com", verified: false });
    mockInsertUser(newUser);
    vi.mocked(sendVerificationEmail).mockResolvedValue(undefined);

    const result = await signupService({
      name: "New User",
      email: "new@example.com",
      password: "Password123!",
    });

    expect(result.emailSent).toBe(true);
    expect(sendVerificationEmail).toHaveBeenCalledTimes(1);
  });

  it("deletes the account and fails when the verification email cannot be sent", async () => {
    mockSelectUsers([]);
    mockInsertUser(makeUser({ email: "new@example.com", verified: false }));
    const deleteWhere = mockDeleteUser();
    vi.mocked(sendVerificationEmail).mockRejectedValue(new Error("SMTP unavailable"));

    await expect(
      signupService({
        name: "New User",
        email: "new@example.com",
        password: "Password123!",
      })
    ).rejects.toThrow("Could not send the verification email");

    expect(deleteWhere).toHaveBeenCalledTimes(1);
  });
});

describe("resendVerificationService", () => {
  function mockUpdateUser() {
    const set = vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) });
    vi.spyOn(db, "update").mockReturnValue({ set } as never);
    return set;
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("replaces the token and sends a new link to an unverified account", async () => {
    vi.mocked(sendVerificationEmail).mockResolvedValue(undefined);
    mockSelectUsers([makeUser({ verified: false, password: "hash", verificationToken: "old-hash" })]);
    const set = mockUpdateUser();

    await expect(resendVerificationService("test@example.com")).resolves.toEqual({ sent: true });

    const sentToken = vi.mocked(sendVerificationEmail).mock.calls[0]?.[2];
    const stored = set.mock.calls[0]?.[0].verificationToken;
    expect(sentToken).toBeTruthy();
    expect(stored).toBeTruthy();
    expect(stored).not.toBe("old-hash");
    expect(stored).not.toBe(sentToken);
  });

  it.each([
    ["an unknown email", []],
    ["a verified account", [makeUser({ verified: true })]],
    ["a Google account", [makeUser({ verified: false, provider: "google" })]],
  ])("sends nothing for %s", async (_name, rows) => {
    mockSelectUsers(rows);
    const set = mockUpdateUser();

    await expect(resendVerificationService("test@example.com")).resolves.toEqual({ sent: false });
    expect(set).not.toHaveBeenCalled();
    expect(sendVerificationEmail).not.toHaveBeenCalled();
  });
});
