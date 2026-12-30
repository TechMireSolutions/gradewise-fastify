import Fastify from "fastify";
import { serializerCompiler, validatorCompiler } from "fastify-type-provider-zod";
import { describe, expect, it, vi } from "vitest";
import type { requireInstructor } from "../../hooks/guards.js";

const service = vi.hoisted(() => ({
  getUserGeminiKeyStatus: vi.fn(async () => ({ hasGeminiApiKey: true })),
  saveUserGeminiKey: vi.fn(async () => ({ hasGeminiApiKey: true })),
  removeUserGeminiKey: vi.fn(async () => ({ hasGeminiApiKey: false })),
}));
vi.mock("./byok.service.js", () => service);

import { registerGeminiKeyRoutes } from "./gemini-key-routes.js";

function build(removedMessage?: string) {
  const app = Fastify();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  const guard = (() => [
    async (request: { user: unknown }) => {
      request.user = { id: 7, role: "student" };
    },
  ]) as unknown as typeof requireInstructor;
  registerGeminiKeyRoutes(app, { path: "/key", guard, removedMessage });
  return app;
}

describe("registerGeminiKeyRoutes", () => {
  it("reads, saves and removes the signed-in user's key without returning it", async () => {
    const app = build("Removed.");
    const apiKey = "AIza-secret";

    const status = await app.inject({ method: "GET", url: "/key" });
    const saved = await app.inject({ method: "PUT", url: "/key", payload: { apiKey } });
    const removed = await app.inject({ method: "DELETE", url: "/key" });

    expect(status.json()).toEqual({ success: true, data: { hasGeminiApiKey: true } });
    expect(saved.json()).toEqual({
      success: true,
      message: "Gemini API key saved.",
      data: { hasGeminiApiKey: true },
    });
    expect(saved.body).not.toContain(apiKey);
    expect(removed.json()).toEqual({
      success: true,
      message: "Removed.",
      data: { hasGeminiApiKey: false },
    });
    expect(service.saveUserGeminiKey).toHaveBeenCalledWith(7, apiKey);
    expect(service.removeUserGeminiKey).toHaveBeenCalledWith(7);
  });

  it("rejects an empty key and omits the removal message when none is set", async () => {
    const app = build();
    const empty = await app.inject({ method: "PUT", url: "/key", payload: { apiKey: " " } });
    const removed = await app.inject({ method: "DELETE", url: "/key" });
    expect(empty.statusCode).toBe(400);
    expect(removed.json()).toEqual({ success: true, data: { hasGeminiApiKey: false } });
  });
});
