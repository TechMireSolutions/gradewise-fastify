import { db, users, assessments, assessmentAttempts, questionBlocks } from "../../db/index.js";
import { containsPattern } from "../../utils/search-pattern.js";
import { eq, ne, sql, and, or, ilike, desc } from "drizzle-orm";
import type { User } from "../../db/schema.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { averageOf, latestResults } from "../analytics/results.js";
import { isStudentAttempt } from "../analytics/shared.js";
import { roundScore } from "../../utils/scores.js";
import type { AdminOverviewResponse, AdminUsersQuery } from "./admin.schema.js";
import { canChangeUserRole } from "../../constants/roles.js";
import { institutesOwnedOnlyBy, isInstituteStaff } from "../institutes/institute-staff.service.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import { createManualUser, publicUserColumns, type CleanUser } from "../auth/user-accounts.js";

/** What the user list shows of an account. */
const listedColumns = { ...publicUserColumns, signInName: signInNameColumn };
type ListedUser = CleanUser & { signInName: string | null };

/** Super admins are listed, and counted, only for another super admin. */
export const visibleTo = (requesterRole?: string) =>
  requesterRole === "super_admin" ? undefined : ne(users.role, "super_admin");

export async function getAdminOverviewService(requesterRole?: string): Promise<AdminOverviewResponse> {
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
    .from(users)
    .where(visibleTo(requesterRole));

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
    })
    .from(assessmentAttempts)
    .where(isStudentAttempt);

  const results = latestResults(isStudentAttempt);
  const [scores] = await db.select({ average: averageOf(results) }).from(results);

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
      averageScore: roundScore(scores?.average),
    },
  };
}

export async function getAdminUsersService(query?: AdminUsersQuery, requesterRole?: string): Promise<{
  users: ListedUser[];
  total: number;
  page?: number;
  limit?: number;
}> {
  const conditions = [visibleTo(requesterRole)];

  if (query?.role) {
    conditions.push(eq(users.role, query.role));
  }

  if (query?.search && query.search.trim() !== "") {
    const term = containsPattern(query.search);
    conditions.push(or(ilike(users.name, term), ilike(signInNameColumn, term)));
  }

  const whereClause = and(...conditions);

  const [countResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(users)
    .where(whereClause);

  const total = Number(countResult?.count ?? 0);

  let q = db
    .select(listedColumns)
    .from(users)
    .where(whereClause)
    // The id settles equal dates, so no user is repeated or skipped between pages.
    .orderBy(desc(users.createdAt), desc(users.id));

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
): Promise<ListedUser> {
  if (userId === requesterId) {
    throw new AppError("SELF_ROLE_CHANGE", "Cannot change your own role", 400);
  }

  const [target] = await db
    .select({ id: users.id, role: users.role, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!target) throw new NotFoundError("User");
  if (!canChangeUserRole(requesterRole, target.role, newRole)) {
    throw new ForbiddenError("You do not have permission to change this user's role");
  }

  // The institute that registered them can set their password, which must never open a staff account.
  if (!target.email && newRole !== "student") {
    throw new ConflictError("This student has no email address, which every other role needs.");
  }

  if (newRole === "student" && (await isInstituteStaff(userId))) {
    throw new ConflictError(
      "This user works in an institute, which needs an instructor account. Remove them from the institute's staff first."
    );
  }

  const [updated] = await db
    .update(users)
    .set({ role: newRole as User["role"], updatedAt: new Date() })
    .where(eq(users.id, userId))
    .returning(listedColumns);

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

    const ownerless = await institutesOwnedOnlyBy(trx, userId);
    if (ownerless.length > 0) {
      throw new ConflictError(
        `This user is the only owner of ${ownerless.join(", ")}. Give the institute another owner first.`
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
  createdBy: number;
}): Promise<ListedUser> {
  const { password, verificationToken, resetToken, ...cleanUser } = await createManualUser(
    { ...input, verified: true },
    "A user with this email already exists."
  );
  return { ...cleanUser, signInName: cleanUser.email };
}
