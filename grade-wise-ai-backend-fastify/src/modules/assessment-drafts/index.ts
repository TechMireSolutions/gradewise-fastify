import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor } from "../../hooks/guards.js";
import { SaveDraftSchema } from "./assessment-drafts.schema.js";
import { deleteDraftService, getDraftService, saveDraftService } from "./assessment-drafts.service.js";

/** The signed-in person's unfinished new assessment, under /api/assessment-drafts/mine. */
export default async function assessmentDraftsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.get("/mine", { preHandler: requireInstructor() }, async ({ user }, reply) =>
    reply.send({ success: true, data: await getDraftService(user.id) })
  );

  f.put("/mine", {
    preHandler: requireInstructor(),
    schema: { body: SaveDraftSchema },
  }, async ({ body, user }, reply) =>
    reply.send({ success: true, data: await saveDraftService(user.id, body) })
  );

  f.delete("/mine", { preHandler: requireInstructor() }, async ({ user }, reply) => {
    await deleteDraftService(user.id);
    return reply.send({ success: true, message: "Draft deleted." });
  });
}
