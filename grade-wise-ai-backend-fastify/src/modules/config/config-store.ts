import { eq } from "drizzle-orm";
import { invalidateConfigCache } from "../../ai/providers.js";
import { db, systemConfigs } from "../../db/index.js";
import { logActivity, type Activity } from "../admin/activity-log.js";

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
 * Creates or replaces settings, and logs who did it, all or nothing. Clears the AI config cache,
 * which reads this table.
 */
export async function saveConfigs(
  settings: Array<{ key: string; value: string }>,
  actorId: number,
  activity: NewActivity
): Promise<void> {
  await db.transaction(async (trx) => {
    for (const { key, value } of settings) {
      await trx
        .insert(systemConfigs)
        .values({ configKey: key, configValue: value })
        .onConflictDoUpdate({ target: systemConfigs.configKey, set: { configValue: value, updatedAt: new Date() } });
    }
    await logActivity(trx, actorId, activity);
  });
  invalidateConfigCache();
}
