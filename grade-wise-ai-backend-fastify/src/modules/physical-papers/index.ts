import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor } from "../../hooks/guards.js";
import { IdParamSchema } from "../../schemas/common.js";
import { PaperParamSchema, SavePaperSchema, UpdatePaperSchema } from "./physical-papers.schema.js";
import {
  createPaperService,
  deletePaperService,
  getPaperService,
  listPapersService,
  markPaperDownloadedService,
  updatePaperService,
} from "./physical-papers.service.js";

/** Saved papers of one assessment, under /api/assessments/:id/papers. */
export default async function physicalPapersModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.get("/", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) => {
    const data = await listPapersService(params.id, user);
    return reply.send({ success: true, data });
  });

  f.post("/", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, body: SavePaperSchema },
  }, async ({ params, body, user }, reply) => {
    const data = await createPaperService(params.id, body, user);
    return reply.code(201).send({ success: true, data });
  });

  f.get("/:paperId", {
    preHandler: requireInstructor(),
    schema: { params: PaperParamSchema },
  }, async ({ params, user }, reply) => {
    const data = await getPaperService(params.id, params.paperId, user);
    return reply.send({ success: true, data });
  });

  f.put("/:paperId", {
    preHandler: requireInstructor(),
    schema: { params: PaperParamSchema, body: UpdatePaperSchema },
  }, async ({ params, body, user }, reply) => {
    const data = await updatePaperService(params.id, params.paperId, body, user);
    return reply.send({ success: true, data });
  });

  f.post("/:paperId/downloaded", {
    preHandler: requireInstructor(),
    schema: { params: PaperParamSchema },
  }, async ({ params, user }, reply) => {
    const data = await markPaperDownloadedService(params.id, params.paperId, user);
    return reply.send({ success: true, data });
  });

  f.delete("/:paperId", {
    preHandler: requireInstructor(),
    schema: { params: PaperParamSchema },
  }, async ({ params, user }, reply) => {
    await deletePaperService(params.id, params.paperId, user);
    return reply.send({ success: true, message: "Paper deleted." });
  });
}
