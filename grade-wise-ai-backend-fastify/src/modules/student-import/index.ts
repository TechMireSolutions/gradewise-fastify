import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor } from "../../hooks/guards.js";
import { perUserRateLimit } from "../../plugins/rate-limit.js";
import { CheckStudentsSchema, ImportStudentsSchema, ReissueSchema } from "./student-import.schema.js";
import {
  checkStudentsService,
  importStudentsService,
  reissueSignInService,
} from "./student-import.service.js";

export default async function studentImportModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.post("/import/check", {
    preHandler: requireInstructor(),
    config: { rateLimit: perUserRateLimit(60) },
    schema: { body: CheckStudentsSchema },
  }, async (request, reply) => {
    return reply.send({ success: true, data: await checkStudentsService(request.body, request.user) });
  });

  // Both routes below may answer with passwords, which nothing on the way may keep.
  f.post("/import", {
    preHandler: requireInstructor(),
    config: { rateLimit: perUserRateLimit(20) },
    schema: { body: ImportStudentsSchema },
  }, async (request, reply) => {
    const data = await importStudentsService(request.body, request.user);
    return reply.code(201).header("cache-control", "no-store").send({ success: true, data });
  });

  f.post("/reissue", {
    preHandler: requireInstructor(),
    config: { rateLimit: perUserRateLimit(20) },
    schema: { body: ReissueSchema },
  }, async (request, reply) => {
    const data = await reissueSignInService(request.body, request.user);
    return reply.header("cache-control", "no-store").send({ success: true, data });
  });
}
