import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";
import type { User } from "../../db/schema.js";
import { buildApp } from "../../app.js";
import { signupService } from "./auth.service.js";

vi.mock("./auth.service.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth.service.js")>();
  return { ...actual, signupService: vi.fn() };
});

function makeUser(verified: boolean): User {
  return {
    id: 1,
    name: "Test User",
    email: "test@example.com",
    password: null,
    role: "student",
    verified,
    verificationToken: null,
    provider: "manual",
    uid: null,
    resetToken: null,
    resetTokenExpires: null,
    createdBy: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe("POST /api/auth/signup route", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    vi.stubEnv("SKIP_CAPTCHA", "true");
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    vi.mocked(signupService).mockReset();
  });

  it("does not issue a session when email verification is required", async () => {
    vi.mocked(signupService).mockResolvedValue({
      user: makeUser(false),
      emailSent: true,
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/auth/signup",
      payload: {
        name: "Test User",
        email: "test@example.com",
        password: "Password123!",
      },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.emailVerificationRequired).toBe(true);
    expect(body.user).toBeUndefined();
    expect(response.headers["set-cookie"]).toBeUndefined();
  });

  it("issues a session for a verified user", async () => {
    vi.mocked(signupService).mockResolvedValue({
      user: makeUser(true),
      emailSent: true,
    });

    const response = await app.inject({
      method: "POST",
      url: "/api/auth/signup",
      payload: {
        name: "Test User",
        email: "test@example.com",
        password: "Password123!",
      },
    });

    expect(response.statusCode).toBe(201);
    const body = response.json();
    expect(body.emailVerificationRequired).toBe(false);
    expect(body.user).toMatchObject({ id: 1, role: "student" });

    const setCookie = response.headers["set-cookie"];
    const cookieValues = Array.isArray(setCookie)
      ? setCookie
      : setCookie
        ? [setCookie]
        : [];
    expect(cookieValues.some((value) => value.includes("gradewise_token="))).toBe(true);
  });
});
