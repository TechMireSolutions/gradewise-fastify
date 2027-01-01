import { eq } from "drizzle-orm";
import { db, systemConfigs } from "../../db/index.js";
import { logActivity, type Activity } from "../admin/activity-log.js";
import type { Transaction } from "../auth/user-accounts.js";
import { invalidateConfigCache } from "./config-cache.js";

export async function getRawConfigValue(key: string): Promise<string | null> {
  const [row] = await db
    .select({ configValue: systemConfigs.configValue })
    .from(systemConfigs)
    .where(eq(systemConfigs.configKey, key))
    .limit(1);
  return row?.configValue ?? null;
}

type NewActivity = Pick<Activity, "action" | "details">;

/**
 * Creates or replaces settings, and logs who did it, all or nothing. An empty value removes a
 * setting. `alongside` makes changes that belong to it in the same transaction.
 */
export async function saveConfigs(
  settings: Array<{ key: string; value: string }>,
  actorId: number,
  activity: NewActivity,
  alongside?: (trx: Transaction) => Promise<void>
): Promise<void> {
  await db.transaction(async (trx) => {
    for (const { key, value } of settings) {
      await trx
        .insert(systemConfigs)
        .values({ configKey: key, configValue: value })
        .onConflictDoUpdate({ target: systemConfigs.configKey, set: { configValue: value, updatedAt: new Date() } });
    }
    await alongside?.(trx);
    await logActivity(trx, actorId, activity);
  });
  invalidateConfigCache();
}
