import fp from "fastify-plugin";
import rateLimit from "@fastify/rate-limit";
import type { FastifyInstance } from "fastify";
import { getRedis } from "../lib/redis.js";

export default fp(async function rateLimitPlugin(app: FastifyInstance) {
  const redis = getRedis();

  await app.register(rateLimit, {
    global: true,
    // Shared campus/office NATs can produce many legitimate requests. Keep a
    // generous global ceiling; sensitive auth routes have stricter per-route
    // limits. Do not ban IPs (which turns throttling into blanket 403s).
    max: 1000,
    timeWindow: "1 minute",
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
