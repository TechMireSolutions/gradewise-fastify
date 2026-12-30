import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import type { requireInstructor } from "../../hooks/guards.js";
import { perIpRateLimit } from "../../plugins/rate-limit.js";
import { SaveGeminiKeySchema } from "../../schemas/common.js";
import {
  getUserGeminiKeyStatus,
  removeUserGeminiKey,
  saveUserGeminiKey,
  testSavedUserGeminiKey,
} from "./byok.service.js";

interface GeminiKeyRouteOptions {
  path: string;
  guard: typeof requireInstructor;
  /** Sent after a key is removed; left out of the reply when not given. */
  removedMessage?: string;
}

/**
 * Status, save, remove and test routes for the signed-in user's own Gemini key.
 * Keys are stored encrypted, and replies only say whether one is saved.
 */
export function registerGeminiKeyRoutes(
  app: FastifyInstance,
  { path, guard, removedMessage }: GeminiKeyRouteOptions
): void {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.get(path, { preHandler: guard() }, async (request, reply) => {
    const data = await getUserGeminiKeyStatus(request.user.id);
    return reply.send({ success: true, data });
  });

  f.put(path, {
    preHandler: guard(),
    config: { rateLimit: perIpRateLimit(20) },
    schema: { body: SaveGeminiKeySchema },
  }, async (request, reply) => {
    const data = await saveUserGeminiKey(request.user.id, request.body.apiKey);
    return reply.send({ success: true, message: "Gemini API key saved.", data });
  });

  f.delete(path, { preHandler: guard() }, async (request, reply) => {
    const data = await removeUserGeminiKey(request.user.id);
    return reply.send({
      success: true,
      ...(removedMessage ? { message: removedMessage } : {}),
      data,
    });
  });

  f.post(`${path}/test`, {
    preHandler: guard(),
    config: { rateLimit: perIpRateLimit(20) },
  }, async (request, reply) => {
    const data = await testSavedUserGeminiKey(request.user.id);
    return reply.send({ success: true, data });
  });
}
