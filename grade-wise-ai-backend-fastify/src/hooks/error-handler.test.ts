import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { buildApp } from "../app.js";
import { perIpRateLimit } from "../plugins/rate-limit.js";
import { NotFoundError, ServiceUnavailableError } from "../utils/errors.js";

const failures: Record<string, () => unknown> = {
  "not-found": () => new NotFoundError("Assessment"),
  unavailable: () => new ServiceUnavailableError("Try again later"),
  // AI SDK errors carry the provider's own status.
  provider: () => Object.assign(new Error("Incorrect API key sk-secret"), { statusCode: 401 }),
  unexpected: () => new Error("password authentication failed for user postgres"),
  "non-error": () => "boom",
};

describe("errorHandler", () => {
  let app: FastifyInstance;
  const logged: string[] = [];

  beforeAll(async () => {
    app = buildApp();
    app.addHook("onRequest", async (request) => {
      request.log.error = ((entry: unknown) => logged.push(JSON.stringify(entry))) as never;
    });
    for (const [name, make] of Object.entries(failures)) {
      app.get(`/fail/${name}`, async () => {
        throw make();
      });
    }
    app.get("/fail/query", async () => {
      throw Object.assign(new Error("Failed query: params: a@example.test"), {
        query: "select",
        params: ["a@example.test"],
        cause: new Error("connection refused"),
      });
    });
    app.post("/validated", { schema: { body: z.object({ name: z.string() }) } }, async () => ({}));
    // Registered as a plugin so it loads after rate limiting, like the real modules.
    app.register(async (routes) => {
      routes.get("/limited", { config: { rateLimit: perIpRateLimit(1) } }, async () => ({}));
    });
    await app.ready();
  });

  afterAll(() => app.close());

  it.each([
    ["not-found", 404, "Assessment not found"],
    ["unavailable", 503, "Try again later"],
    ["provider", 500, "Internal server error"],
    ["unexpected", 500, "Internal server error"],
    ["non-error", 500, "An unexpected error occurred"],
  ])("answers %s with %i", async (name, statusCode, message) => {
    const response = await app.inject(`/fail/${name}`);
    expect(response.statusCode).toBe(statusCode);
    expect(response.json()).toEqual({ success: false, message });
  });

  it("logs why a query failed without the values in it", async () => {
    logged.length = 0;
    await app.inject("/fail/query");
    expect(logged.join()).toContain("connection refused");
    expect(logged.join()).not.toContain("a@example.test");
  });

  it("keeps Fastify's own 4xx answers", async () => {
    const invalid = await app.inject({ method: "POST", url: "/validated", payload: { name: 1 } });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json()).toMatchObject({ success: false, message: expect.stringContaining("Name") });

    const malformed = await app.inject({
      method: "POST",
      url: "/validated",
      headers: { "content-type": "application/json" },
      payload: "{",
    });
    expect(malformed.statusCode).toBe(400);

    expect((await app.inject("/limited")).statusCode).toBe(200);
    const limited = await app.inject("/limited");
    expect(limited.statusCode).toBe(429);
    expect(limited.json().message).toContain("Too many requests");
  });
});
