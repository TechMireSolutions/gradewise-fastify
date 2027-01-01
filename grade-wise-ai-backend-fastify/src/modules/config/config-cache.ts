/** Every saved setting, read from the database at most once a minute. */
import { db, systemConfigs } from "../../db/index.js";

const CACHE_MS = 60_000;

let cached: Record<string, string> | null = null;
let expiresAt = 0;
let generation = 0;

export async function getConfigs(): Promise<Record<string, string>> {
  if (cached && Date.now() < expiresAt) return cached;

  const readAs = generation;
  const rows = await db.select().from(systemConfigs);
  const configs: Record<string, string> = {};
  for (const { configKey, configValue } of rows) {
    if (configKey && configValue) configs[configKey] = configValue;
  }
  // A change that was saved during the read must not be hidden by what was read before it.
  if (readAs === generation) {
    cached = configs;
    expiresAt = Date.now() + CACHE_MS;
  }
  return configs;
}

/** Call it after every change. Other processes notice the change within a minute. */
export function invalidateConfigCache(): void {
  generation += 1;
  cached = null;
}
