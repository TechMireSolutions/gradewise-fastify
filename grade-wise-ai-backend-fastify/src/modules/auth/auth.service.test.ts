import { describe, it, expect, vi, beforeEach } from "vitest";
import bcrypt from "bcryptjs";
import { db } from "../../db/index.js";
import type { User } from "../../db/schema.js";
import { sendVerificationEmail } from "../../utils/email.js";
import { loginService, signupService } from "./auth.service.js";

vi.mock("../../utils/email.js", () => ({
  sendVerificationEmail: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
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
    createdBy: null,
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
      loginService({ email: "test@example.com", password: "ValidPassword123!" })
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
      loginService({ email: "test@example.com", password: "ValidPassword123!" })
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
      loginService({ email: "super@example.com", password: "superadmin123" })
    ).rejects.toThrow("legacy default password");
  });

  it("accepts a super admin with a reset password", async () => {
    mockSelectUsers([
      makeUser({
        role: "super_admin",
        password: bcrypt.hashSync("NewSecurePassword123!", 4),
      }),
    ]);

    const user = await loginService({
      email: "super@example.com",
      password: "NewSecurePassword123!",
    });

    expect(user.role).toBe("super_admin");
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
