/** The record of what site admins did. */
import { desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { activityLog, users, type ACTIVITY_ACTIONS } from "../../db/schema.js";
import type { Transaction } from "../auth/user-accounts.js";
import type { ActivityQuery } from "./admin.schema.js";

export interface Activity {
  action: (typeof ACTIVITY_ACTIONS)[number];
  /** The account that was changed. */
  targetId?: number;
  /** Never a key, a password or a person's name. */
  details?: Record<string, string | number>;
}

const nameOf = (userId: number) => sql<string>`(select ${users.name} from ${users} where ${users.id} = ${userId})`;

/** Call it in the transaction of the change itself, so that neither exists without the other. */
export async function logActivity(
  trx: Transaction,
  actorId: number,
  { action, targetId, details = {} }: Activity
): Promise<void> {
  await trx.insert(activityLog).values({
    action,
    actorId,
    actorName: nameOf(actorId),
    targetId: targetId ?? null,
    targetName: targetId === undefined ? null : nameOf(targetId),
    details,
  });
}

/** Puts `name` in place of the names the log kept of this person. */
export async function renameInActivityLog(trx: Transaction, userId: number, name: string): Promise<void> {
  await trx.update(activityLog).set({ actorName: name }).where(eq(activityLog.actorId, userId));
  await trx.update(activityLog).set({ targetName: name }).where(eq(activityLog.targetId, userId));
}

export async function listActivityService({ page, limit }: ActivityQuery) {
  const [entries, total] = await Promise.all([
    db
      .select({
        id: activityLog.id,
        action: activityLog.action,
        actorName: activityLog.actorName,
        targetName: activityLog.targetName,
        details: activityLog.details,
        createdAt: activityLog.createdAt,
      })
      .from(activityLog)
      .orderBy(desc(activityLog.id))
      .limit(limit)
      .offset((page - 1) * limit),
    db.$count(activityLog),
  ]);
  return { entries, total, page, limit };
}
