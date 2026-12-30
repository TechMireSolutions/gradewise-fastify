import { eq } from "drizzle-orm";
import { invalidateConfigCache } from "../../ai/providers.js";
import { db, systemConfigs } from "../../db/index.js";

export async function getRawConfigValue(key: string): Promise<string | null> {
  const [row] = await db
    .select({ configValue: systemConfigs.configValue })
    .from(systemConfigs)
    .where(eq(systemConfigs.configKey, key))
    .limit(1);
  return row?.configValue ?? null;
}

/** Creates or replaces one setting. Clears the AI config cache, which reads this table. */
export async function upsertConfig(key: string, value: string): Promise<void> {
  const [existing] = await db
    .select({ id: systemConfigs.id })
    .from(systemConfigs)
    .where(eq(systemConfigs.configKey, key))
    .limit(1);
  if (existing) {
    await db
      .update(systemConfigs)
      .set({ configValue: value, updatedAt: new Date() })
      .where(eq(systemConfigs.id, existing.id));
  } else {
    await db.insert(systemConfigs).values({ configKey: key, configValue: value });
  }
  invalidateConfigCache();
}
