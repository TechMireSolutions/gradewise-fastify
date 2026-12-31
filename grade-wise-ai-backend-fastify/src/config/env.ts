/** Read on every call, never at import time, so tests can stub the environment. */
export function isProduction(): boolean {
  return process.env["NODE_ENV"] === "production";
}

export function isDevelopment(): boolean {
  return process.env["NODE_ENV"] === "development";
}

export const LOCAL_FRONTEND_URL = "http://localhost:3000";

/** The FRONTEND_URL allowlist. The first entry is the address used in emails. */
export function frontendOrigins(): string[] {
  return (process.env["FRONTEND_URL"] ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export function isAsyncJobsRequested(): boolean {
  return process.env["USE_ASYNC_JOBS"] === "true";
}

const DEFAULT_INVITE_DAILY_LIMIT = 400;

/** Invitation emails sent per day, over all instructors. */
export function inviteDailyLimit(): number {
  const limit = Number(process.env["INVITE_DAILY_LIMIT"]);
  return Number.isInteger(limit) && limit > 0 ? limit : DEFAULT_INVITE_DAILY_LIMIT;
}
