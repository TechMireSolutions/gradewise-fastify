import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor } from "../../hooks/guards.js";
import { IdParamSchema } from "../../schemas/common.js";
import { InstituteSetParamsSchema, MarkingSetSchema } from "./marking-sets.schema.js";
import {
  createInstituteSetService,
  createMySetService,
  deleteInstituteSetService,
  deleteMySetService,
  listInstituteSetsService,
  listMySetsService,
  updateInstituteSetService,
  updateMySetService,
} from "./marking-sets.service.js";

/** Saved marking rules: a person's own under /api/marking-sets, an institute's under /api/institutes/:id/marking-sets. */
export default async function markingSetsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();
  const preHandler = requireInstructor();

  f.get("/marking-sets", { preHandler }, async ({ user }, reply) =>
    reply.send({ success: true, data: await listMySetsService(user.id) })
  );

  f.post("/marking-sets", { preHandler, schema: { body: MarkingSetSchema } }, async ({ body, user }, reply) =>
    reply.code(201).send({ success: true, data: await createMySetService(user.id, body) })
  );

  f.put("/marking-sets/:id", { preHandler, schema: { params: IdParamSchema, body: MarkingSetSchema } }, async ({ params, body, user }, reply) =>
    reply.send({ success: true, data: await updateMySetService(user.id, params.id, body) })
  );

  f.delete("/marking-sets/:id", { preHandler, schema: { params: IdParamSchema } }, async ({ params, user }, reply) => {
    await deleteMySetService(user.id, params.id);
    return reply.send({ success: true, message: "Marking set deleted." });
  });

  // The services check what someone may do in the institute.

  f.get("/institutes/:id/marking-sets", { preHandler, schema: { params: IdParamSchema } }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await listInstituteSetsService(params.id, user) })
  );

  f.post("/institutes/:id/marking-sets", {
    preHandler,
    schema: { params: IdParamSchema, body: MarkingSetSchema },
  }, async ({ params, body, user }, reply) =>
    reply.code(201).send({ success: true, data: await createInstituteSetService(params.id, body, user) })
  );

  f.put("/institutes/:id/marking-sets/:setId", {
    preHandler,
    schema: { params: InstituteSetParamsSchema, body: MarkingSetSchema },
  }, async ({ params, body, user }, reply) =>
    reply.send({ success: true, data: await updateInstituteSetService(params.id, params.setId, body, user) })
  );

  f.delete("/institutes/:id/marking-sets/:setId", {
    preHandler,
    schema: { params: InstituteSetParamsSchema },
  }, async ({ params, user }, reply) => {
    await deleteInstituteSetService(params.id, params.setId, user);
    return reply.send({ success: true, message: "Marking set deleted." });
  });
}
