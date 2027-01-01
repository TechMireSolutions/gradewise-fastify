import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../config/config-cache.js", () => ({ getConfigs: async () => ({}), invalidateConfigCache: () => {} }));
import type { FastifyInstance } from "fastify";
import type { User } from "../../db/schema.js";
import { buildApp } from "../../app.js";
import { resendVerificationService, signupService } from "./auth.service.js";

vi.mock("./auth.service.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth.service.js")>();
  return { ...actual, signupService: vi.fn(), resendVerificationService: vi.fn() };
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
    temporaryPasswordExpires: null,
    stoppedAt: null,
    erasedAt: null,
    inviteSentAt: null,
    createdBy: null,
    registeredInstituteId: null,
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

describe("POST /api/auth/logout route", () => {
  it("clears the session and this account's 1-click sign-in, but no other account's", async () => {
    const app = buildApp();
    await app.ready();
    const token = app.jwt.sign({ id: 7, email: "a@example.test", role: "student" });
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      cookies: { gradewise_token: token, gradewise_remember_7: "x", gradewise_remember_8: "y" },
    });
    const cleared = response.cookies.map(({ name, value, path }) => ({ name, value, path }));
    expect(cleared).toEqual([
      { name: "gradewise_remember_7", value: "", path: "/api/auth" },
      { name: "gradewise_token", value: "", path: "/" },
    ]);

    const malformed = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      cookies: { gradewise_token: "not-a-jwt" },
    });
    expect(malformed.statusCode).toBe(200);
    await app.close();
  });
});

describe("client IP detection", () => {
  it("ignores forged X-Forwarded-For entries", async () => {
    const app = buildApp();
    app.get("/ip", async (request) => ({ ip: request.ip }));
    await app.ready();
    const ipFor = async (forwarded: string, remoteAddress = "127.0.0.1") =>
      (
        await app.inject({ url: "/ip", remoteAddress, headers: { "x-forwarded-for": forwarded } })
      ).json().ip;

    // The local proxy appends the real address after whatever the client sent.
    expect(await ipFor("9.9.9.9, 203.0.113.7")).toBe("203.0.113.7");
    expect(await ipFor("203.0.113.7, 127.0.0.1")).toBe("203.0.113.7");
    // Bypassing the proxy: the header is not trusted at all.
    expect(await ipFor("9.9.9.9", "198.51.100.4")).toBe("198.51.100.4");
    await app.close();
  });
});

describe("POST /api/auth/resend-verification route", () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = buildApp();
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("answers the same whether the email was sent, skipped or failed", async () => {
    const bodies: unknown[] = [];
    for (const outcome of [
      () => Promise.resolve({ sent: true }),
      () => Promise.resolve({ sent: false }),
      () => Promise.reject(new Error("mail server down")),
    ]) {
      vi.mocked(resendVerificationService).mockImplementationOnce(outcome);
      const response = await app.inject({
        method: "POST",
        url: "/api/auth/resend-verification",
        payload: { email: "test@example.com" },
      });
      expect(response.statusCode).toBe(200);
      bodies.push(response.json());
    }
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
  });
});
