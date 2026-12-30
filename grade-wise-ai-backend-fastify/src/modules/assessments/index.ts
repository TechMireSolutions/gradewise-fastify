import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor, requireSignIn } from "../../hooks/guards.js";
import { z } from "zod";
import {
  CreateAssessmentSchema,
  UpdateAssessmentSchema,
  EnrollStudentSchema,
  PhysicalPaperSchema,
} from "./assessments.schema.js";
import {
  createAssessmentService,
  getInstructorAssessmentsService,
  getAssessmentService,
  updateAssessmentService,
  deleteAssessmentService,
  enrollStudentService,
  unenrollStudentService,
  getEnrolledStudentsService,
  previewQuestionsService,
  getAssessmentAIPromptService,
  generatePhysicalPaperService,
  cloneAssessmentService,
} from "./assessments.service.js";

import { PAGE_COVERAGE_WARNING_HEADER } from "../../constants/headers.js";
import { IdParamSchema, IdStudentIdParamSchema } from "../../schemas/common.js";

export default async function assessmentsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  // POST /api/assessments
  f.post("/", {
    preHandler: requireInstructor(),
    schema: { body: CreateAssessmentSchema },
  }, async (request, reply) => {
    const user = request.user;
    const assessment = await createAssessmentService(request.body, user.id);
    return reply.code(201).send({ success: true, message: "Assessment created.", data: assessment });
  });

  // GET /api/assessments
  f.get("/", {
    preHandler: requireInstructor(),
  }, async (request, reply) => {
    const user = request.user;
    const data = await getInstructorAssessmentsService(user.id);
    return reply.send({ success: true, data });
  });

  // GET /api/assessments/:id
  f.get("/:id", {
    preHandler: requireSignIn(),
    schema: { params: IdParamSchema },
  }, async (request, reply) => {
    const user = request.user;
    const data = await getAssessmentService(request.params.id, user.id, user.role);
    return reply.send({ success: true, data });
  });

  // PUT /api/assessments/:id
  f.put("/:id", {
    preHandler: requireInstructor(),
    schema: {
      params: IdParamSchema,
      body: UpdateAssessmentSchema,
    },
  }, async (request, reply) => {
    const user = request.user;
    const data = await updateAssessmentService(request.params.id, request.body, user.id, user.role);
    return reply.send({ success: true, message: "Assessment updated.", data });
  });

  // POST /api/assessments/:id/clone
  f.post("/:id/clone", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async (request, reply) => {
    const user = request.user;
    const cloned = await cloneAssessmentService(request.params.id, user.id, user.role);
    return reply.code(201).send({ success: true, message: "Assessment cloned successfully.", data: cloned });
  });

  // DELETE /api/assessments/:id
  f.delete("/:id", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async (request, reply) => {
    const user = request.user;
    await deleteAssessmentService(request.params.id, user.id, user.role);
    return reply.send({ success: true, message: "Assessment deleted." });
  });

  // POST /api/assessments/:id/enroll
  f.post("/:id/enroll", {
    preHandler: requireInstructor(),
    schema: {
      params: IdParamSchema,
      body: EnrollStudentSchema,
    },
  }, async (request, reply) => {
    const user = request.user;
    await enrollStudentService(request.params.id, request.body.email, user.id, user.role);
    return reply.send({ success: true, message: "Student enrolled." });
  });

  // DELETE /api/assessments/:id/enroll/:studentId
  f.delete("/:id/enroll/:studentId", {
    preHandler: requireInstructor(),
    schema: { params: IdStudentIdParamSchema },
  }, async (request, reply) => {
    const user = request.user;
    await unenrollStudentService(request.params.id, request.params.studentId, user.id, user.role);
    return reply.send({ success: true, message: "Student unenrolled." });
  });

  // GET /api/assessments/:id/enrolled-students
  f.get("/:id/enrolled-students", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async (request, reply) => {
    const user = request.user;
    const data = await getEnrolledStudentsService(request.params.id, user.id, user.role);
    return reply.send({ success: true, data });
  });

  // GET /api/assessments/:id/preview-questions
  f.get("/:id/preview-questions", {
    preHandler: requireInstructor(),
    schema: {
      params: IdParamSchema,
      querystring: z.object({ language: z.string().optional().default("en") }),
    },
  }, async (request, reply) => {
    const user = request.user;
    const { questions, pageCoverage } = await previewQuestionsService(
      request.params.id,
      request.query.language,
      user.id,
      user.role
    );
    return reply.send({ success: true, questions, pageCoverage });
  });

  // GET /api/assessments/:id/ai-prompt
  f.get("/:id/ai-prompt", {
    preHandler: requireInstructor(),
    schema: {
      params: IdParamSchema,
      querystring: z.object({ language: z.string().optional() }),
    },
  }, async (request, reply) => {
    const user = request.user;
    const data = await getAssessmentAIPromptService(
      request.params.id,
      user.id,
      user.role,
      request.query.language
    );
    return reply.send({ success: true, data });
  });

  // POST /api/assessments/:id/print
  f.post("/:id/print", {
    preHandler: requireInstructor(),
    schema: {
      params: IdParamSchema,
      body: PhysicalPaperSchema,
    },
  }, async (request, reply) => {
    const user = request.user;
    const { pdf: pdfBuffer, pageWarning } = await generatePhysicalPaperService(
      request.params.id,
      request.body,
      user.id,
      user.role
    );
    if (pageWarning) {
      reply.header(PAGE_COVERAGE_WARNING_HEADER, encodeURIComponent(pageWarning));
    }
    reply.header("Content-Type", "application/pdf");
    reply.header("Content-Disposition", `attachment; filename="assessment-${request.params.id}.pdf"`);
    return reply.send(pdfBuffer);
  });
}
