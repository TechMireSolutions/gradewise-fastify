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

describe("perAccountLimit", () => {
  it("lets a class sign in from one address but limits tries for one account", async () => {
    vi.stubEnv("REDIS_URL", "");
    vi.resetModules();
    const { default: rateLimitPlugin, perAccountLimit, perIpRateLimit } = await import("./rate-limit.js");
    const { errorHandler } = await import("../hooks/error-handler.js");
    const app = Fastify();
    app.setErrorHandler(errorHandler);
    await app.register(rateLimitPlugin);
    app.post("/login", {
      config: { rateLimit: perIpRateLimit(5) },
      preHandler: perAccountLimit(app, 2),
    }, async () => ({ ok: true }));
    const signIn = async (signInName: string) =>
      (await app.inject({ method: "POST", url: "/login", payload: { signInName } })).statusCode;

    expect([await signIn("a@x.test"), await signIn("A@x.test "), await signIn("a@x.test")]).toEqual([200, 200, 429]);
    expect([await signIn("b@x.test"), await signIn("c@x.test"), await signIn("d@x.test")]).toEqual([200, 200, 429]);
    await app.close();
    vi.unstubAllEnvs();
  });

  it("counts one sign-in name together, however it is typed", async () => {
    const { normalizeSignInName } = await import("../utils/credentials.js");
    expect([" city-9a/7 ", "City-9A/7"].map(normalizeSignInName)).toEqual(["CITY-9A/7", "CITY-9A/7"]);
    expect(normalizeSignInName(" Ali@X.test")).toBe("ali@x.test");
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
