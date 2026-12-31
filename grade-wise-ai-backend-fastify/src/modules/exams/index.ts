import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor } from "../../hooks/guards.js";
import { IdParamSchema } from "../../schemas/common.js";
import { getExamResultsService } from "./exam-results.service.js";
import { enrollInExamService, getExamStudentsService, removeFromExamService } from "./exam-students.service.js";
import {
  AddSubjectSchema,
  CreateExamSchema,
  EnrollInExamSchema,
  ExamsQuerySchema,
  RemoveFromExamSchema,
  SubjectParamsSchema,
  UpdateExamSchema,
  UpdateSubjectSchema,
} from "./exams.schema.js";
import {
  addSubjectService,
  createExamService,
  deleteExamService,
  getExamService,
  listExamsService,
  removeSubjectService,
  updateExamService,
  updateSubjectService,
} from "./exams.service.js";

/** Exams made of several assessments, under /api/exams. The services check whose exam it is. */
export default async function examsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.get("/", {
    preHandler: requireInstructor(),
    schema: { querystring: ExamsQuerySchema },
  }, async ({ query, user }, reply) =>
    reply.send({ success: true, data: await listExamsService(query.instituteId, user) })
  );

  f.post("/", {
    preHandler: requireInstructor(),
    schema: { body: CreateExamSchema },
  }, async ({ body, user }, reply) =>
    reply.code(201).send({ success: true, data: await createExamService(body, user) })
  );

  f.get("/:id", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await getExamService(params.id, user) })
  );

  f.put("/:id", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, body: UpdateExamSchema },
  }, async ({ params, body, user }, reply) =>
    reply.send({ success: true, data: await updateExamService(params.id, body, user) })
  );

  f.delete("/:id", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) => {
    await deleteExamService(params.id, user);
    return reply.send({ success: true, message: "Exam deleted." });
  });

  f.get("/:id/results", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await getExamResultsService(params.id, user) })
  );

  // ─── Subjects ───────────────────────────────────────────────────────────────

  f.post("/:id/subjects", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, body: AddSubjectSchema },
  }, async ({ params, body, user }, reply) =>
    reply.code(201).send({ success: true, data: await addSubjectService(params.id, body, user) })
  );

  f.put("/:id/subjects/:assessmentId", {
    preHandler: requireInstructor(),
    schema: { params: SubjectParamsSchema, body: UpdateSubjectSchema },
  }, async ({ params, body, user }, reply) => {
    await updateSubjectService(params.id, params.assessmentId, body, user);
    return reply.send({ success: true, message: "Subject saved." });
  });

  f.delete("/:id/subjects/:assessmentId", {
    preHandler: requireInstructor(),
    schema: { params: SubjectParamsSchema },
  }, async ({ params, user }, reply) => {
    await removeSubjectService(params.id, params.assessmentId, user);
    return reply.send({ success: true, message: "Subject removed." });
  });

  // ─── Students ───────────────────────────────────────────────────────────────

  f.get("/:id/students", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await getExamStudentsService(params.id, user) })
  );

  f.post("/:id/enrollments", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, body: EnrollInExamSchema },
  }, async ({ params, body, user }, reply) =>
    reply.send({ success: true, data: await enrollInExamService(params.id, body, user) })
  );

  f.post("/:id/enrollments/remove", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, body: RemoveFromExamSchema },
  }, async ({ params, body, user }, reply) =>
    reply.send({ success: true, data: await removeFromExamService(params.id, body, user) })
  );
}
