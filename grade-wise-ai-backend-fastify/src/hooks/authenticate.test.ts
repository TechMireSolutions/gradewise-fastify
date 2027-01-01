import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("../modules/config/config-cache.js", () => ({ getConfigs: async () => ({}), invalidateConfigCache: () => {} }));
import type { FastifyRequest, FastifyReply } from "fastify";

const { mockLimit, mockSelect, mockSetAuthCookie } = vi.hoisted(() => {
  const mockLimit = vi.fn();
  const mockWhere = vi.fn(() => ({ limit: mockLimit }));
  const mockFrom = vi.fn(() => ({ where: mockWhere }));
  const mockSelect = vi.fn(() => ({ from: mockFrom }));
  const mockSetAuthCookie = vi.fn();
  return { mockLimit, mockSelect, mockSetAuthCookie };
});

vi.mock("../db/index.js", () => ({
  db: {
    select: mockSelect,
  },
  users: {
    id: "id",
    email: "email",
    role: "role",
  },
}));

vi.mock("../utils/auth-cookie.js", () => ({
  setAuthCookie: mockSetAuthCookie,
}));

import { authenticate } from "./authenticate.js";
import { credentialFingerprint } from "../utils/remember-token.js";

describe("authenticate hook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows request to continue when token payload has valid id and matching DB role", async () => {
    mockLimit.mockResolvedValueOnce([
      { id: 42, email: "teacher@gradewise.ai", role: "instructor", verified: true },
    ]);

    const mockRequest = {
      jwtVerify: vi.fn().mockResolvedValue(undefined),
      user: { id: 42, email: "teacher@gradewise.ai", role: "instructor" },
      server: { jwt: { sign: vi.fn() } },
    } as unknown as FastifyRequest;

    const mockReply = {
      code: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    } as unknown as FastifyReply;

    await authenticate(mockRequest, mockReply);

    expect(mockRequest.jwtVerify).toHaveBeenCalledTimes(1);
    expect(mockReply.code).not.toHaveBeenCalled();
    expect(mockReply.send).not.toHaveBeenCalled();
    expect(mockSetAuthCookie).not.toHaveBeenCalled();
    expect(mockRequest.user).toEqual({
      id: 42,
      email: "teacher@gradewise.ai",
      role: "instructor",
    });
  });

  it("returns 401 with 'Invalid token payload' when user id or role is missing", async () => {
    const mockRequestMissingId = {
      jwtVerify: vi.fn().mockResolvedValue(undefined),
      user: { email: "no-id@gradewise.ai", role: "student" },
    } as unknown as FastifyRequest;

    const mockReply = {
      code: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    } as unknown as FastifyReply;

    await authenticate(mockRequestMissingId, mockReply);

    expect(mockReply.code).toHaveBeenCalledWith(401);
    expect(mockReply.send).toHaveBeenCalledWith({
      success: false,
      message: "Invalid token payload",
    });
  });

  it("returns 401 with 'Unauthorized — invalid or missing token' when jwtVerify throws", async () => {
    const mockRequest = {
      jwtVerify: vi.fn().mockRejectedValue(new Error("Token expired")),
      user: undefined,
    } as unknown as FastifyRequest;

    const mockReply = {
      code: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    } as unknown as FastifyReply;

    await authenticate(mockRequest, mockReply);

    expect(mockReply.code).toHaveBeenCalledWith(401);
    expect(mockReply.send).toHaveBeenCalledWith({
      success: false,
      message: "Unauthorized — invalid or missing token",
    });
  });

  it("returns 401 when user no longer exists in DB", async () => {
    mockLimit.mockResolvedValueOnce([]);

    const mockRequest = {
      jwtVerify: vi.fn().mockResolvedValue(undefined),
      user: { id: 999, email: "deleted@gradewise.ai", role: "student" },
    } as unknown as FastifyRequest;

    const mockReply = {
      code: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    } as unknown as FastifyReply;

    await authenticate(mockRequest, mockReply);

    expect(mockReply.code).toHaveBeenCalledWith(401);
    expect(mockReply.send).toHaveBeenCalledWith({
      success: false,
      message: "Unauthorized — user session is no longer valid",
    });
  });

  it("updates request.user and refreshes auth cookie when DB role differs from stale JWT role", async () => {
    mockLimit.mockResolvedValueOnce([
      { id: 7, email: "admin@gradewise.ai", role: "super_admin", verified: true },
    ]);

    const mockSign = vi.fn().mockReturnValue("refreshed-jwt-token");
    const mockRequest = {
      jwtVerify: vi.fn().mockResolvedValue(undefined),
      user: { id: 7, email: "admin@gradewise.ai", role: "student" },
      server: { jwt: { sign: mockSign } },
    } as unknown as FastifyRequest;

    const mockReply = {
      code: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    } as unknown as FastifyReply;

    await authenticate(mockRequest, mockReply);

    expect(mockReply.code).not.toHaveBeenCalled();
    expect(mockRequest.user).toEqual({
      id: 7,
      email: "admin@gradewise.ai",
      role: "super_admin",
    });
    expect(mockSign).toHaveBeenCalledWith({
      id: 7,
      email: "admin@gradewise.ai",
      role: "super_admin",
      cv: expect.any(String),
    }, { expiresIn: 86_400 });
    expect(mockSetAuthCookie).toHaveBeenCalledWith(mockReply, "refreshed-jwt-token", 86_400);
  });

  it("uses the role stored in the database, never one inferred from the email", async () => {
    mockLimit.mockResolvedValueOnce([
      { id: 1, email: "superadmin@gmail.com", role: "student", verified: true },
    ]);

    const mockSign = vi.fn();
    const mockRequest = {
      jwtVerify: vi.fn().mockResolvedValue(undefined),
      user: { id: 1, email: "superadmin@gmail.com", role: "student" },
      server: { jwt: { sign: mockSign } },
    } as unknown as FastifyRequest;

    const mockReply = {
      code: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    } as unknown as FastifyReply;

    await authenticate(mockRequest, mockReply);

    expect(mockRequest.user.role).toBe("student");
    expect(mockSign).not.toHaveBeenCalled();
  });

  it("ends sessions opened before the password was changed", async () => {
    const session = (cv?: string) =>
      ({
        jwtVerify: vi.fn().mockResolvedValue(undefined),
        user: { id: 3, email: "a@gradewise.ai", role: "student", ...(cv ? { cv } : {}) },
      }) as unknown as FastifyRequest;
    const run = async (request: FastifyRequest) => {
      mockLimit.mockResolvedValueOnce([
        { id: 3, email: "a@gradewise.ai", role: "student", verified: true, password: "new", uid: null },
      ]);
      const reply = { code: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() };
      await authenticate(request, reply as unknown as FastifyReply);
      return reply.code.mock.calls[0]?.[0];
    };

    expect(await run(session(credentialFingerprint({ password: "old", uid: null })))).toBe(401);
    expect(await run(session(credentialFingerprint({ password: "new", uid: null })))).toBeUndefined();
    // Sessions from before this check existed keep working until they expire.
    expect(await run(session())).toBeUndefined();
  });

  it("ends the open session of a stopped account", async () => {
    mockLimit.mockResolvedValueOnce([{ id: 5, email: "s@gradewise.ai", role: "student", verified: true, stoppedAt: new Date() }]);
    const request = {
      jwtVerify: vi.fn().mockResolvedValue(undefined),
      user: { id: 5, email: "s@gradewise.ai", role: "student" },
    } as unknown as FastifyRequest;
    const reply = { code: vi.fn().mockReturnThis(), send: vi.fn().mockReturnThis() };
    await authenticate(request, reply as unknown as FastifyReply);
    expect(reply.code).toHaveBeenCalledWith(401);
    expect(reply.send).toHaveBeenCalledWith({ success: false, message: "ACCOUNT_STOPPED" });
  });

  it("rejects a user whose email is not verified", async () => {
    mockLimit.mockResolvedValueOnce([
      { id: 2, email: "unverified@gradewise.ai", role: "student", verified: false },
    ]);

    const mockRequest = {
      jwtVerify: vi.fn().mockResolvedValue(undefined),
      user: { id: 2, email: "unverified@gradewise.ai", role: "student" },
      server: { jwt: { sign: vi.fn() } },
    } as unknown as FastifyRequest;

    const mockReply = {
      code: vi.fn().mockReturnThis(),
      send: vi.fn().mockReturnThis(),
    } as unknown as FastifyReply;

    await authenticate(mockRequest, mockReply);

    expect(mockReply.code).toHaveBeenCalledWith(401);
    expect(mockReply.send).toHaveBeenCalledWith({
      success: false,
      message: "Unauthorized — email address is not verified",
    });
    expect(mockSetAuthCookie).not.toHaveBeenCalled();
  });
});
