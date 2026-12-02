import { describe, it, expect, vi, beforeEach } from "vitest";
import type { FastifyRequest, FastifyReply } from "fastify";

const { mockLimit, mockWhere, mockFrom, mockSelect, mockSetAuthCookie } = vi.hoisted(() => {
  const mockLimit = vi.fn();
  const mockWhere = vi.fn(() => ({ limit: mockLimit }));
  const mockFrom = vi.fn(() => ({ where: mockWhere }));
  const mockSelect = vi.fn(() => ({ from: mockFrom }));
  const mockSetAuthCookie = vi.fn();
  return { mockLimit, mockWhere, mockFrom, mockSelect, mockSetAuthCookie };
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

describe("authenticate hook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows request to continue when token payload has valid id and matching DB role", async () => {
    mockLimit.mockResolvedValueOnce([
      { id: 42, email: "teacher@gradewise.ai", role: "instructor" },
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
      { id: 7, email: "admin@gradewise.ai", role: "super_admin" },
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
    });
    expect(mockSetAuthCookie).toHaveBeenCalledWith(mockReply, "refreshed-jwt-token");
  });

  it("enforces super_admin role for superadmin@gmail.com even if JWT/DB had an older role", async () => {
    mockLimit.mockResolvedValueOnce([
      { id: 1, email: "superadmin@gmail.com", role: "student" },
    ]);

    const mockSign = vi.fn().mockReturnValue("superadmin-jwt-token");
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

    expect(mockRequest.user.role).toBe("super_admin");
    expect(mockSetAuthCookie).toHaveBeenCalledWith(mockReply, "superadmin-jwt-token");
  });
});
