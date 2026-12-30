import fp from "fastify-plugin";
import rateLimit from "@fastify/rate-limit";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { getRedis } from "../lib/redis.js";

/**
 * Route limit counted per signed-in user, because a whole campus can share one
 * IP address. Runs after the route's own `authenticate` preHandler.
 */
export function perUserRateLimit(max: number, timeWindow: string) {
  return {
    max,
    timeWindow,
    hook: "preHandler" as const,
    keyGenerator: (request: FastifyRequest) =>
      `user-${(request.user as { id: number }).id}`,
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
