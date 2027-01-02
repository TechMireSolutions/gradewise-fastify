/** Keeps results that cost money in Redis, which survives a restart. Redis is only a saving, never a condition. */
import { getRedis } from "../lib/redis.js";
import { errorMessage } from "./errors.js";

/** The stored value, or null when there is none or Redis does not answer. */
export async function readStoredJson(key: string): Promise<unknown> {
  try {
    const stored = await getRedis()?.get(key);
    return stored ? (JSON.parse(stored) as unknown) : null;
  } catch {
    return null;
  }
}

export async function storeJson(key: string, value: unknown, ttlMs: number): Promise<void> {
  try {
    await getRedis()?.set(key, JSON.stringify(value), "PX", ttlMs);
  } catch (err) {
    console.warn(`[Redis] ${key.split(":")[0]} could not be stored:`, errorMessage(err));
  }
}
