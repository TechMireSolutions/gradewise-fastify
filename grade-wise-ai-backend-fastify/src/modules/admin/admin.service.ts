import bcrypt from "bcryptjs";
import { db, users, assessments, assessmentAttempts, questionBlocks } from "../../db/index.js";
import { eq, sql, and, or, ilike, desc } from "drizzle-orm";
import type { User } from "../../db/schema.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { roundScore, completedAttemptPercentageAvgSql } from "../analytics/shared.js";
import type { AdminOverviewResponse, AdminUsersQuery } from "./admin.schema.js";
import { canChangeUserRole } from "../../constants/roles.js";

export async function getAdminOverviewService(): Promise<AdminOverviewResponse> {
  const [userCounts] = await db
    .select({
      total: sql<number>`count(*)`,
      admins: sql<number>`count(case when ${users.role} = 'admin' then 1 end)`,
      instructors: sql<number>`count(case when ${users.role} = 'instructor' then 1 end)`,
      students: sql<number>`count(case when ${users.role} = 'student' then 1 end)`,
      superAdmins: sql<number>`count(case when ${users.role} = 'super_admin' then 1 end)`,
      verified: sql<number>`count(case when ${users.verified} = true then 1 end)`,
      unverified: sql<number>`count(case when ${users.verified} = false then 1 end)`,
    })
    .from(users);

  const [assessmentCounts] = await db
    .select({
      total: sql<number>`count(*)`,
      executed: sql<number>`count(case when ${assessments.isExecuted} = true then 1 end)`,
    })
    .from(assessments);

  const [attemptCounts] = await db
    .select({
      total: sql<number>`count(*)`,
      completed: sql<number>`count(case when ${assessmentAttempts.status} = 'completed' then 1 end)`,
      avgScore: completedAttemptPercentageAvgSql(),
    })
    .from(assessmentAttempts);

  return {
    users: {
      total: Number(userCounts?.total ?? 0),
      admins: Number(userCounts?.admins ?? 0),
      instructors: Number(userCounts?.instructors ?? 0),
      students: Number(userCounts?.students ?? 0),
      superAdmins: Number(userCounts?.superAdmins ?? 0),
      verified: Number(userCounts?.verified ?? 0),
      unverified: Number(userCounts?.unverified ?? 0),
    },
    assessments: {
      total: Number(assessmentCounts?.total ?? 0),
      executed: Number(assessmentCounts?.executed ?? 0),
    },
    attempts: {
      total: Number(attemptCounts?.total ?? 0),
      completed: Number(attemptCounts?.completed ?? 0),
      averageScore: roundScore(attemptCounts?.avgScore),
    },
  };
}

export type CleanUser = Omit<User, "password" | "verificationToken" | "resetToken">;

export async function getAdminUsersService(query?: AdminUsersQuery): Promise<{
  users: CleanUser[];
  total: number;
  page?: number;
  limit?: number;
}> {
  const conditions = [];

  if (query?.role) {
    conditions.push(eq(users.role, query.role));
  }

  if (query?.search && query.search.trim() !== "") {
    const term = `%${query.search.trim()}%`;
    conditions.push(or(ilike(users.name, term), ilike(users.email, term)));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(whereClause);

  const total = Number(countResult?.count ?? 0);

  let q = db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      verified: users.verified,
      provider: users.provider,
      uid: users.uid,
      resetTokenExpires: users.resetTokenExpires,
      createdBy: users.createdBy,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(whereClause)
    .orderBy(desc(users.createdAt));

  const page = query?.page ?? 1;
  const limit = query?.limit;

  if (limit) {
    const offset = (page - 1) * limit;
    const paginatedUsers = await q.limit(limit).offset(offset);
    return {
      users: paginatedUsers,
      total,
      page,
      limit,
    };
  }

  const allUsers = await q;
  return {
    users: allUsers,
    total,
  };
}

export async function changeUserRoleService(
  userId: number,
  newRole: string,
  requesterId: number,
  requesterRole: string
): Promise<CleanUser> {
  if (userId === requesterId) {
    throw new AppError("SELF_ROLE_CHANGE", "Cannot change your own role", 400);
  }

  const [target] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!target) throw new NotFoundError("User");
  if (!canChangeUserRole(requesterRole, target.role, newRole)) {
    throw new ForbiddenError("You do not have permission to change this user's role");
  }

  const [updated] = await db
    .update(users)
    .set({ role: newRole as User["role"], updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      verified: users.verified,
      provider: users.provider,
      uid: users.uid,
      resetTokenExpires: users.resetTokenExpires,
      createdBy: users.createdBy,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    });

  if (!updated) throw new NotFoundError("User");
  return updated;
}

export async function removeUserService(userId: number, requesterId: number): Promise<void> {
  if (userId === requesterId) {
    throw new AppError("SELF_DELETE", "Cannot delete your own account", 400);
  }

  await db.transaction(async (trx) => {
    // The lock stops the user from creating an assessment between the check and
    // the delete.
    const [target] = await trx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1)
      .for("update");
    if (!target) throw new NotFoundError("User");

    // Deleting the owner would cascade to these assessments and to every
    // student attempt and result in them.
    const [owned] = await trx
      .select({ count: sql<number>`count(*)` })
      .from(assessments)
      .where(eq(assessments.instructorId, userId));
    const ownedCount = Number(owned?.count ?? 0);
    if (ownedCount > 0) {
      throw new ConflictError(
        `This user owns ${ownedCount} assessment${ownedCount === 1 ? "" : "s"}. Deleting the account would also erase them and all their student results. Delete the assessments first, or change the user's role to remove their access.`
      );
    }

    // Detach question blocks created by this user before delete
    await trx
      .update(questionBlocks)
      .set({ createdBy: null })
      .where(eq(questionBlocks.createdBy, userId));
    await trx.delete(users).where(eq(users.id, userId));
  });
}

export async function createAdminUserService(input: {
  name: string;
  email: string;
  password: string;
  role: "admin" | "instructor" | "student";
}): Promise<CleanUser> {
  const normalizedEmail = input.email.toLowerCase().trim();
  const existing = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, normalizedEmail))
    .limit(1);

  if (existing.length > 0) {
    throw new ConflictError("A user with this email already exists.");
  }

  const hashedPassword = await bcrypt.hash(input.password, 12);
  const [newUser] = await db
    .insert(users)
    .values({
      name: input.name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: input.role,
      verified: true,
      provider: "manual",
    })
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      verified: users.verified,
      provider: users.provider,
      uid: users.uid,
      resetTokenExpires: users.resetTokenExpires,
      createdBy: users.createdBy,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    });

  if (!newUser) {
    throw new AppError("CREATE_FAILED", "Failed to create user", 500);
  }

  return newUser;
}
