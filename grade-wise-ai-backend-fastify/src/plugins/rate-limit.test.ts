import Fastify from "fastify";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("perUserRateLimit", () => {
  it("limits each user separately on a shared IP address", async () => {
    vi.stubEnv("REDIS_URL", "");
    vi.resetModules();
    const { default: rateLimitPlugin, perUserRateLimit } = await import("./rate-limit.js");
    const app = Fastify();
    await app.register(rateLimitPlugin);
    app.post("/start", {
      preHandler: [async (request) => {
        (request as { user?: unknown }).user = { id: Number(request.headers["x-user"]) };
      }],
      config: { rateLimit: perUserRateLimit(2, "1 minute") },
    }, async () => ({ ok: true }));
    const start = async (user: string) =>
      (await app.inject({ method: "POST", url: "/start", headers: { "x-user": user } })).statusCode;

    expect([await start("1"), await start("1"), await start("1")]).toEqual([200, 200, 429]);
    expect(await start("2")).toBe(200);
    await app.close();
    vi.unstubAllEnvs();
  });
});

describe("rate limiting while Redis is unreachable", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("keeps answering requests", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("REDIS_URL", "redis://127.0.0.1:1");
    vi.resetModules();
    const { default: rateLimitPlugin } = await import("./rate-limit.js");
    const { getRedis, pingRedis } = await import("../lib/redis.js");

    const app = Fastify();
    await app.register(rateLimitPlugin);
    app.get("/probe", async () => ({ ok: true }));

    expect((await app.inject("/probe")).statusCode).toBe(200);
    expect(await pingRedis()).toBe(false);

    getRedis()?.disconnect();
    await app.close();
  }, 3_000);
});
