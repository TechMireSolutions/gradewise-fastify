import { isAsyncJobsRequested } from "./config/env.js";
import { APP_VERSION } from "./constants/app.js";
import { db } from "./db/index.js";
import { sql } from "drizzle-orm";
import { getEmailStatus } from "./utils/email.js";

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await db.execute(sql`SELECT 1`);
    return true;
  } catch {
    return false;
  }
}

export async function getHealthStatus() {
  const [database, redis, email] = await Promise.all([
    checkDatabaseHealth(),
    import("./lib/redis.js").then((m) => m.pingRedis()),
    getEmailStatus(),
  ]);

  const status = database ? "ok" : "degraded";

  return {
    status,
    timestamp: new Date().toISOString(),
    version: APP_VERSION,
    checks: {
      database,
      redis: process.env["REDIS_URL"] ? redis : "disabled",
      encryption: process.env["ENCRYPTION_KEY"] ? "enabled" : "missing",
      asyncJobs: isAsyncJobsRequested() ? "enabled" : "disabled",
      email,
    },
  };
}
