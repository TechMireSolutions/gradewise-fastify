import { db, users, assessments, assessmentAttempts } from "../../db/index.js";
import { containsPattern } from "../../utils/search-pattern.js";
import { eq, sql, and, or, ilike, desc, isNotNull, isNull } from "drizzle-orm";
import type { User } from "../../db/schema.js";
import { ConflictError, ForbiddenError } from "../../utils/errors.js";
import { averageOf, latestResults } from "../analytics/results.js";
import { isStudentAttempt } from "../analytics/shared.js";
import { roundScore } from "../../utils/scores.js";
import type { AdminOverviewResponse, AdminUsersQuery } from "./admin.schema.js";
import { canGiveRole, canManageAccount } from "../../constants/roles.js";
import type { Requester } from "../institutes/institute-access.js";
import { institutesOwnedOnlyBy, isInstituteStaff } from "../institutes/institute-staff.service.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import { createManualUser, publicUserColumns, type CleanUser } from "../auth/user-accounts.js";
import { lockManagedAccount } from "./account-status.service.js";
import { logActivity } from "./activity-log.js";

/** What the user list shows of an account. */
const listedColumns = { ...publicUserColumns, signInName: signInNameColumn };
type ListedUser = CleanUser & {
  signInName: string | null;
  /** Whether the requester may change, stop or start this account. */
  canManage: boolean;
  /** Institutes that nobody could run as owner while this account is stopped. */
  onlyOwnerOf: string[];
};

/** Accounts whose personal data was erased are left out of the list and its counts. */
const isNotErased = isNull(users.erasedAt);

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
      stopped: sql<number>`count(${users.stoppedAt})`,
    })
    .from(users)
    .where(isNotErased);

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
      stopped: Number(userCounts?.stopped ?? 0),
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

export async function getAdminUsersService(
  { role, status, search, page, limit }: AdminUsersQuery,
  requesterRole: string
): Promise<{ users: ListedUser[]; total: number; page: number; limit: number }> {
  const term = search?.trim() ? containsPattern(search) : null;
  const conditions = and(
    isNotErased,
    role && eq(users.role, role),
    status && (status === "stopped" ? isNotNull(users.stoppedAt) : isNull(users.stoppedAt)),
    term ? or(ilike(users.name, term), ilike(signInNameColumn, term)) : undefined
  );

  const [total, rows] = await Promise.all([
    db.$count(users, conditions),
    db
      .select(listedColumns)
      .from(users)
      .where(conditions)
      // The id settles equal dates, so no user is repeated or skipped between pages.
      .orderBy(desc(users.createdAt), desc(users.id))
      .limit(limit)
      .offset((page - 1) * limit),
  ]);
  const ownedAlone = await institutesOwnedOnlyBy(rows.map(({ id }) => id));
  return {
    users: rows.map((user) => ({
      ...user,
      canManage: canManageAccount(requesterRole, user.role),
      onlyOwnerOf: ownedAlone.get(user.id) ?? [],
    })),
    total,
    page,
    limit,
  };
}

export async function changeUserRoleService(
  userId: number,
  newRole: User["role"],
  requester: Requester
): Promise<void> {
  await db.transaction(async (trx) => {
    const target = await lockManagedAccount(trx, userId, requester);
    if (!canGiveRole(requester.role, newRole)) {
      throw new ForbiddenError("You do not have permission to give this role.");
    }
    if (target.role === newRole) return;

    // The institute that registered them can set their password, which must never open a staff account.
    if (!target.email && newRole !== "student") {
      throw new ConflictError("This student has no email address, which every other role needs.");
    }
    if (newRole === "student" && (await isInstituteStaff(userId, trx))) {
      throw new ConflictError(
        "This user works in an institute, which needs an instructor account. Remove them from the institute's staff first."
      );
    }

    await trx.update(users).set({ role: newRole, updatedAt: new Date() }).where(eq(users.id, userId));
    await logActivity(trx, requester.id, {
      action: "role_changed",
      targetId: userId,
      details: { from: target.role, to: newRole },
    });
  });
}

export async function createAdminUserService(
  input: { name: string; email: string; password: string; role: User["role"] },
  requester: Requester
): Promise<Pick<User, "id" | "name" | "email" | "role">> {
  if (!canGiveRole(requester.role, input.role)) {
    throw new ForbiddenError("You do not have permission to give this role.");
  }
  return db.transaction(async (trx) => {
    const { id, name, email, role } = await createManualUser(
      { ...input, verified: true, createdBy: requester.id },
      "A user with this email already exists.",
      trx
    );
    await logActivity(trx, requester.id, { action: "user_created", targetId: id, details: { role } });
    return { id, name, email, role };
  });
}
