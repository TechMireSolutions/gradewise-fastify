import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  AdminOverviewResponseSchema,
  AdminUsersQuerySchema,
  ChangeRoleBodySchema,
  CreateAdminUserBodySchema,
} from "./admin.schema.js";
import {
  getAdminOverviewService,
  changeUserRoleService,
} from "./admin.service.js";
import { isStudentAttempt } from "../analytics/shared.js";
import { db } from "../../db/index.js";
import { eraseUserService, handOverService, stopUserService } from "./account-status.service.js";

describe("Admin Module Schema Validation", () => {
  it("validates a valid AdminOverviewResponse", () => {
    const validData = {
      users: {
        total: 100,
        admins: 5,
        instructors: 25,
        students: 70,
        superAdmins: 1,
        verified: 80,
        unverified: 20,
        stopped: 3,
      },
      assessments: {
        total: 15,
        executed: 10,
      },
      attempts: {
        total: 250,
        completed: 230,
        averageScore: 84.5,
      },
    };

    const parsed = AdminOverviewResponseSchema.safeParse(validData);
    expect(parsed.success).toBe(true);
  });

  it("validates AdminUsersQuerySchema pagination and filtering", () => {
    const query = {
      search: "Alice",
      role: "student",
      page: "2",
      limit: "25",
    };

    const parsed = AdminUsersQuerySchema.safeParse(query);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.page).toBe(2);
      expect(parsed.data.limit).toBe(25);
      expect(parsed.data.role).toBe("student");
      expect(parsed.data.search).toBe("Alice");
    }

    // handles empty string query params gracefully
    const emptyQuery = { search: "", role: "" };
    const emptyParsed = AdminUsersQuerySchema.safeParse(emptyQuery);
    expect(emptyParsed.success).toBe(true);
    if (emptyParsed.success) {
      expect(emptyParsed.data.role).toBeUndefined();
      expect(emptyParsed.data.search).toBeUndefined();
    }
  });

  it("rejects invalid role in ChangeRoleBodySchema", () => {
    const invalid = { newRole: "moderator" };
    const parsed = ChangeRoleBodySchema.safeParse(invalid);
    expect(parsed.success).toBe(false);
  });

  it("accepts valid roles in ChangeRoleBodySchema", () => {
    expect(ChangeRoleBodySchema.safeParse({ newRole: "admin" }).success).toBe(true);
    expect(ChangeRoleBodySchema.safeParse({ newRole: "instructor" }).success).toBe(true);
    expect(ChangeRoleBodySchema.safeParse({ newRole: "student" }).success).toBe(true);
    expect(ChangeRoleBodySchema.safeParse({ newRole: "super_admin" }).success).toBe(false);
  });

  it("validates CreateAdminUserBodySchema correctly", () => {
    const valid = {
      name: "Dr. Jane Smith",
      email: "jane.smith@university.edu",
      password: "SecurePassword123!",
      role: "instructor",
    };
    const parsed = CreateAdminUserBodySchema.safeParse(valid);
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe("Dr. Jane Smith");
      expect(parsed.data.role).toBe("instructor");
    }

    // rejects short password
    expect(CreateAdminUserBodySchema.safeParse({ ...valid, password: "123" }).success).toBe(false);
    // rejects invalid email
    expect(CreateAdminUserBodySchema.safeParse({ ...valid, email: "invalid-email" }).success).toBe(false);
    // rejects super_admin role
    expect(CreateAdminUserBodySchema.safeParse({ ...valid, role: "super_admin" }).success).toBe(false);
  });
});

describe("Admin Service Logic", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  /** A transaction whose reads answer with `selected`, one after the other. */
  const mockTransaction = (...selected: unknown[][]) => {
    const query = (rows: unknown[]) => {
      const chain: Record<string, unknown> = {
        then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve),
      };
      for (const method of ["from", "where", "limit", "orderBy", "for", "set", "values"]) chain[method] = () => chain;
      return chain;
    };
    const trx = {
      select: vi.fn(() => query(selected.shift() ?? [])),
      update: vi.fn(() => query([])),
      insert: vi.fn(() => query([])),
      delete: vi.fn(() => query([])),
    };
    vi.spyOn(db, "transaction").mockImplementation(((run: (t: unknown) => unknown) => run(trx)) as never);
    return trx;
  };
  const account = (role: string, more: object = {}) => ({
    id: 7, role, email: "a@example.test", verified: true, provider: "manual", password: null, stoppedAt: null, erasedAt: null, ...more,
  });
  const admin = { id: 1, role: "admin" };
  const superAdmin = { id: 2, role: "super_admin" };

  it.each([
    ["an admin", admin, "admin"],
    ["an admin", admin, "super_admin"],
    ["the super admin", superAdmin, "super_admin"],
  ])("does not let %s (%o) change or stop an account with the role %s", async (_who, requester, role) => {
    const trx = mockTransaction([account(role)], [account(role)]);
    await expect(changeUserRoleService(7, "student", requester)).rejects.toMatchObject({ statusCode: 403 });
    await expect(stopUserService(7, requester)).rejects.toMatchObject({ statusCode: 403 });
    expect(trx.update).not.toHaveBeenCalled();
  });

  it("lets only the super admin make someone an admin", async () => {
    mockTransaction([account("instructor")]);
    await expect(changeUserRoleService(7, "admin", admin)).rejects.toMatchObject({ statusCode: 403 });
    const trx = mockTransaction([account("instructor")]);
    await changeUserRoleService(7, "admin", superAdmin);
    expect(trx.update).toHaveBeenCalledTimes(1);
    expect(trx.insert).toHaveBeenCalledTimes(1);
  });

  it("never gives the super admin role by a role change", async () => {
    mockTransaction([account("admin")]);
    await expect(changeUserRoleService(7, "super_admin", superAdmin)).rejects.toMatchObject({ statusCode: 403 });
  });

  it("gives no staff role to a student without email, whose institute can set their password", async () => {
    mockTransaction([account("student", { email: null })]);
    await expect(changeUserRoleService(7, "instructor", superAdmin)).rejects.toThrow("no email address");
  });

  it("stops an account once and logs it once", async () => {
    const trx = mockTransaction([account("student")], [account("student", { stoppedAt: new Date() })]);
    await stopUserService(7, admin);
    await stopUserService(7, admin);
    expect(trx.update).toHaveBeenCalledTimes(1);
    expect(trx.insert).toHaveBeenCalledTimes(1);
  });

  it("erases only a stopped account", async () => {
    const trx = mockTransaction([], [account("student")]);
    await expect(eraseUserService(7, superAdmin)).rejects.toThrow("Stop this account first");
    expect(trx.delete).not.toHaveBeenCalled();
  });

  it.each([
    ["an instructor", { role: "instructor" }],
    ["a stopped admin", { stoppedAt: new Date() }],
    ["an unverified admin", { verified: false }],
  ])("does not hand the super admin role to %s", async (_who, more) => {
    const trx = mockTransaction([account("super_admin", { id: 2 }), { ...account("admin"), ...more }]);
    await expect(handOverService({ userId: 7, password: "x" }, superAdmin)).rejects.toMatchObject({ statusCode: 409 });
    expect(trx.update).not.toHaveBeenCalled();
  });

  it("hands over only after the right password", async () => {
    const trx = mockTransaction([account("super_admin", { id: 2, password: "$2b$04$invalid" }), account("admin")]);
    await expect(handOverService({ userId: 7, password: "wrong" }, superAdmin)).rejects.toThrow("not correct");
    expect(trx.update).not.toHaveBeenCalled();
  });

  it("getAdminOverviewService aggregates metrics", async () => {
    const mockUserCounts = { total: 10, admins: 2, instructors: 3, students: 5, superAdmins: 1, verified: 8, unverified: 2 };
    const mockAssessmentCounts = { total: 4, executed: 2 };
    const mockAttemptCounts = { total: 20, completed: 18 };

    const where = vi.fn().mockReturnValue([mockUserCounts]);
    const attemptsWhere = vi.fn().mockReturnValue([mockAttemptCounts]);
    let callCount = 0;
    vi.spyOn(db, "select").mockImplementation(() => {
      callCount = (callCount % 4) + 1;
      return {
        from: vi.fn().mockReturnValue(
          callCount === 1
            ? { where }
            : callCount === 2
            ? [mockAssessmentCounts]
            : callCount === 3
            ? { where: attemptsWhere }
            : [{ average: 78.4 }]
        ),
      } as never;
    });

    const overview = await getAdminOverviewService();
    expect(overview.users.total).toBe(10);
    expect(overview.users.admins).toBe(2);
    expect(overview.assessments.total).toBe(4);
    expect(overview.attempts.averageScore).toBe(78.4);
    expect(attemptsWhere).toHaveBeenCalledWith(isStudentAttempt);
  });
});
