import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor } from "../../hooks/guards.js";
import { perUserRateLimit } from "../../plugins/rate-limit.js";
import { CheckEmailsSchema, ImportStudentsSchema, ReissueSchema } from "./student-import.schema.js";
import {
  checkEmailsService,
  importStudentsService,
  reissueSignInService,
} from "./student-import.service.js";

export default async function studentImportModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.post("/import/check", {
    preHandler: requireInstructor(),
    config: { rateLimit: perUserRateLimit(60) },
    schema: { body: CheckEmailsSchema },
  }, async (request, reply) => {
    return reply.send({ success: true, data: await checkEmailsService(request.body.emails) });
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
    const { studentIds, signInMethod } = request.body;
    const data = await reissueSignInService(studentIds, signInMethod, request.user.id);
    return reply.header("cache-control", "no-store").send({ success: true, data });
  });
}
