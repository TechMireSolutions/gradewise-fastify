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
  removeUserService,
} from "./admin.service.js";
import { isStudentAttempt } from "../analytics/shared.js";
import { db } from "../../db/index.js";
import { AppError, NotFoundError } from "../../utils/errors.js";

describe("Admin Module Schema Validation", () => {
  it("validates a valid AdminOverviewResponse", () => {
    const validData = {
      users: {
        total: 100,
        admins: 5,
        instructors: 25,
        students: 70,
        verified: 80,
        unverified: 20,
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
    expect(ChangeRoleBodySchema.safeParse({ newRole: "super_admin" }).success).toBe(true);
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

  it("changeUserRoleService prevents changing self role", async () => {
    await expect(changeUserRoleService(5, "instructor", 5, "admin")).rejects.toThrow(AppError);
    await expect(changeUserRoleService(5, "instructor", 5, "admin")).rejects.toThrow("Cannot change your own role");
  });

  it("prevents admins from promoting users to super_admin", async () => {
    const limit = vi.fn().mockResolvedValue([{ id: 7, role: "student" }]);
    vi.spyOn(db, "select").mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({ limit }),
      }),
    } as never);

    await expect(
      changeUserRoleService(7, "super_admin", 1, "admin")
    ).rejects.toThrow("permission");
  });

  it("lets super admins promote users to super_admin", async () => {
    const limit = vi.fn().mockResolvedValue([{ id: 7, role: "admin", email: "a@example.test" }]);
    vi.spyOn(db, "select").mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({ limit }),
      }),
    } as never);
    const promoted = { id: 7, role: "super_admin" };
    const set = vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({ returning: vi.fn().mockResolvedValue([promoted]) }),
    });
    vi.spyOn(db, "update").mockReturnValue({ set } as never);

    await expect(changeUserRoleService(7, "super_admin", 1, "super_admin")).resolves.toEqual(promoted);
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ role: "super_admin" }));
  });

  it("gives no staff role to a student without email, whose institute can set their password", async () => {
    const limit = vi.fn().mockResolvedValue([{ id: 9, role: "student", email: null }]);
    vi.spyOn(db, "select").mockReturnValue({
      from: vi.fn().mockReturnValue({ where: vi.fn().mockReturnValue({ limit }) }),
    } as never);
    await expect(changeUserRoleService(9, "instructor", 1, "super_admin")).rejects.toThrow("no email address");
  });

  it("prevents admins from modifying an existing super_admin", async () => {
    const limit = vi.fn().mockResolvedValue([{ id: 8, role: "super_admin" }]);
    vi.spyOn(db, "select").mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({ limit }),
      }),
    } as never);

    await expect(
      changeUserRoleService(8, "instructor", 1, "admin")
    ).rejects.toThrow("permission");
  });

  it("removeUserService prevents self deletion", async () => {
    await expect(removeUserService(10, 10)).rejects.toThrow(AppError);
    await expect(removeUserService(10, 10)).rejects.toThrow("Cannot delete your own account");
  });

  describe("removeUserService", () => {
    const mockTransaction = (selected: unknown[][]) => {
      const query = (rows: unknown[]) => {
        const chain: Record<string, unknown> = {
          then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve),
        };
        for (const method of ["from", "innerJoin", "where", "limit", "for", "set"]) chain[method] = () => chain;
        return chain;
      };
      const trx = {
        select: vi.fn(() => query(selected.shift() ?? [])),
        update: vi.fn(() => query([])),
        delete: vi.fn(() => query([])),
      };
      vi.spyOn(db, "transaction").mockImplementation(((run: (t: unknown) => unknown) => run(trx)) as never);
      return trx;
    };

    it("refuses to delete a user who owns assessments", async () => {
      const trx = mockTransaction([[{ id: 7 }], [{ count: "2" }]]);
      await expect(removeUserService(7, 1)).rejects.toMatchObject({
        statusCode: 409,
        message: expect.stringContaining("owns 2 assessments"),
      });
      expect(trx.delete).not.toHaveBeenCalled();
    });

    it("deletes a user who owns none", async () => {
      const trx = mockTransaction([[{ id: 7 }], [{ count: "0" }]]);
      await removeUserService(7, 1);
      expect(trx.delete).toHaveBeenCalledTimes(1);
    });

    it("keeps the only owner of an institute", async () => {
      const trx = mockTransaction([[{ id: 7 }], [{ count: "0" }], [{ name: "City School" }]]);
      await expect(removeUserService(7, 1)).rejects.toMatchObject({
        statusCode: 409,
        message: expect.stringContaining("only owner of City School"),
      });
      expect(trx.delete).not.toHaveBeenCalled();
    });

    it("reports an unknown user", async () => {
      mockTransaction([[]]);
      await expect(removeUserService(7, 1)).rejects.toThrow(NotFoundError);
    });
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

    const overview = await getAdminOverviewService("super_admin");
    expect(where).toHaveBeenLastCalledWith(undefined);
    expect(overview.users.total).toBe(10);
    expect(overview.users.admins).toBe(2);
    expect(overview.assessments.total).toBe(4);
    expect(overview.attempts.averageScore).toBe(78.4);
    expect(attemptsWhere).toHaveBeenCalledWith(isStudentAttempt);

    // An admin's user list leaves super admins out, so the totals must too.
    await getAdminOverviewService("admin");
    expect(where.mock.lastCall?.[0]).toBeDefined();
  });
});
