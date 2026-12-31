import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor } from "../../hooks/guards.js";
import { IdParamSchema } from "../../schemas/common.js";
import { RenameTemplateSchema, SaveTemplateSchema } from "./assessment-templates.schema.js";
import {
  createTemplateService,
  deleteTemplateService,
  listTemplatesService,
  renameTemplateService,
} from "./assessment-templates.service.js";

/** The signed-in person's own assessment templates, under /api/assessment-templates. */
export default async function assessmentTemplatesModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.get("/", { preHandler: requireInstructor() }, async ({ user }, reply) =>
    reply.send({ success: true, data: await listTemplatesService(user.id) })
  );

  f.post("/", {
    preHandler: requireInstructor(),
    schema: { body: SaveTemplateSchema },
  }, async ({ body, user }, reply) =>
    reply.code(201).send({ success: true, data: await createTemplateService(user.id, body) })
  );

  f.put("/:id", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, body: RenameTemplateSchema },
  }, async ({ params, body, user }, reply) =>
    reply.send({ success: true, data: await renameTemplateService(user.id, params.id, body.name) })
  );

  f.delete("/:id", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) => {
    await deleteTemplateService(user.id, params.id);
    return reply.send({ success: true, message: "Template deleted." });
  });
}
