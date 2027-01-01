import fp from "fastify-plugin";
import rateLimit from "@fastify/rate-limit";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { getRedis } from "../lib/redis.js";
import { normalizeSignInName } from "../utils/credentials.js";
import { AppError } from "../utils/errors.js";

const DEFAULT_WINDOW = "15 minutes";

/** A number, or a function that reads it from the settings. */
type Max = number | (() => Promise<number>);

/** Route limit counted per client IP address. */
export function perIpRateLimit(max: Max, timeWindow = DEFAULT_WINDOW) {
  return { max, timeWindow };
}

/**
 * Route limit counted per signed-in user, because a whole campus can share one
 * IP address. Runs after the route's own `authenticate` preHandler.
 */
export function perUserRateLimit(max: number, timeWindow = DEFAULT_WINDOW) {
  return {
    max,
    timeWindow,
    hook: "preHandler" as const,
    keyGenerator: (request: FastifyRequest) =>
      `user-${request.user.id}`,
  };
}

/**
 * Counts tries for one account from one address. For use beside a wider per-IP
 * limit: the plugin runs only one route limit per request.
 */
export function perAccountLimit(app: FastifyInstance, max: Max, timeWindow = DEFAULT_WINDOW) {
  const check = app.createRateLimit({
    max,
    timeWindow,
    keyGenerator: (request) => {
      const { signInName } = request.body as { signInName: string };
      return `account-${request.ip}-${normalizeSignInName(signInName)}`;
    },
  });
  return async (request: FastifyRequest) => {
    const limit = await check(request);
    if (!limit.isAllowed && limit.isExceeded) {
      throw new AppError("RATE_LIMITED", `Too many tries. Retry after ${limit.ttlInSeconds} seconds.`, 429);
    }
  };
}

export default fp(async function rateLimitPlugin(app: FastifyInstance) {
  const redis = getRedis();

  await app.register(rateLimit, {
    global: true,
    // Shared campus/office NATs can produce many legitimate requests. Keep a
    // generous global ceiling; sensitive auth routes have stricter per-route
    // limits. Do not ban IPs (which turns throttling into blanket 403s).
    max: 1000,
    timeWindow: "1 minute",
    // A Redis outage must not take the API down. Limits pause until it returns.
    skipOnError: true,
    ...(redis ? { redis: redis as never } : {}),
    errorResponseBuilder(_req, context) {
      return {
        statusCode: context.statusCode,
        success: false,
        message: `Too many requests. Retry after ${Math.ceil(context.ttl / 1000)} seconds.`,
        retryAfter: context.ttl,
      };
    },
  });
});
