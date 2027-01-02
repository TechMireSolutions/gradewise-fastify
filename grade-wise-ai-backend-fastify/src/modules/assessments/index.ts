import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor, requireSignIn } from "../../hooks/guards.js";
import { z } from "zod";
import {
  CreateAssessmentSchema,
  UpdateAssessmentSchema,
  EnrollStudentSchema,
  StudentIdsSchema,
  CandidateFiltersSchema,
  CandidatesQuerySchema,
  PhysicalPaperSchema,
  ReplaceQuestionSchema,
  CheckLinkSchema,
  SourceChoicesSchema,
  SourceParamSchema,
  SourcePartsQuerySchema,
} from "./assessments.schema.js";
import {
  createAssessmentService,
  getAssessmentsService,
  getAssessmentService,
  updateAssessmentService,
  deleteAssessmentService,
  enrollStudentService,
  enrollStudentsService,
  enrollMyselfService,
  undoEnrollmentsService,
  getCandidatesService,
  getSelectableCandidatesService,
  unenrollStudentService,
  getEnrolledStudentsService,
  previewQuestionsService,
  getAssessmentAIPromptService,
  generatePhysicalPaperService,
  cloneAssessmentService,
} from "./assessments.service.js";

import { replaceQuestionService } from "./question-replacement.service.js";
import { checkSourceLink } from "./source-links.js";
import {
  chooseSourcePartsService,
  getSourcePartsService,
  getSourcesService,
  readSourceAgainService,
} from "./source-review.service.js";
import { perUserRateLimit } from "../../plugins/rate-limit.js";
import { PAGE_COVERAGE_WARNING_HEADER, UNPRINTABLE_TEXT_HEADER } from "../../constants/headers.js";
import { AssessmentScopeQuerySchema, IdParamSchema, IdStudentIdParamSchema } from "../../schemas/common.js";

const PAPER_CONTENT_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
} as const;

export default async function assessmentsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  // POST /api/assessments
  f.post("/", {
    preHandler: requireInstructor(),
    schema: { body: CreateAssessmentSchema },
  }, async (request, reply) => {
    const assessment = await createAssessmentService(request.body, request.user);
    return reply.code(201).send({ success: true, message: "Assessment created.", data: assessment });
  });

  // POST /api/assessments/check-link: can this source link be read?
  f.post("/check-link", {
    preHandler: requireInstructor(),
    // Every call downloads a file of up to 20 MB.
    config: { rateLimit: perUserRateLimit(60) },
    schema: { body: CheckLinkSchema },
  }, async (request, reply) => {
    const data = await checkSourceLink(request.body.url);
    return reply.send({ success: true, data });
  });

  // GET /api/assessments: the user's own, an institute's, or with `scope=all` everyone's (admins only)
  f.get("/", {
    preHandler: requireInstructor(),
    schema: { querystring: AssessmentScopeQuerySchema },
  }, async (request, reply) => {
    const data = await getAssessmentsService(request.query, request.user);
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

  // GET /api/assessments/:id/candidates: the students this user may enroll, filtered and in pages
  f.get("/:id/candidates", {
    // Generous for searching, but slows down copying the whole student list.
    config: { rateLimit: perUserRateLimit(300) },
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, querystring: CandidatesQuerySchema },
  }, async (request, reply) => {
    const data = await getCandidatesService(request.params.id, request.query, request.user);
    return reply.send({ success: true, data });
  });

  // GET /api/assessments/:id/candidates/ids: all matches not enrolled yet, for "Select all"
  f.get("/:id/candidates/ids", {
    config: { rateLimit: perUserRateLimit(40) },
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, querystring: CandidateFiltersSchema },
  }, async (request, reply) => {
    const data = await getSelectableCandidatesService(request.params.id, request.query, request.user);
    return reply.send({ success: true, data });
  });

  // POST /api/assessments/:id/enrollments: enroll many students at once
  f.post("/:id/enrollments", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, body: StudentIdsSchema },
  }, async (request, reply) => {
    const data = await enrollStudentsService(request.params.id, request.body, request.user);
    return reply.send({ success: true, message: `${data.enrolledIds.length} students enrolled.`, data });
  });

  // POST /api/assessments/:id/enrollments/me: take an exam you manage, as its students do
  f.post("/:id/enrollments/me", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) => {
    await enrollMyselfService(params.id, user.id, user.role);
    return reply.send({ success: true, message: "You can now take this exam." });
  });

  // POST /api/assessments/:id/enrollments/undo
  f.post("/:id/enrollments/undo", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema, body: StudentIdsSchema },
  }, async (request, reply) => {
    const { id, role } = request.user;
    const data = await undoEnrollmentsService(request.params.id, request.body.studentIds, id, role);
    return reply.send({ success: true, message: `${data.removed} enrollments undone.`, data });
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

  // GET /api/assessments/:id/sources: what was read from each link
  f.get("/:id/sources", {
    preHandler: requireInstructor(),
    schema: { params: IdParamSchema },
  }, async ({ params, user }, reply) => {
    return reply.send({ success: true, data: await getSourcesService(params.id, user) });
  });

  // GET /api/assessments/:id/sources/:sourceId/parts
  f.get("/:id/sources/:sourceId/parts", {
    preHandler: requireInstructor(),
    schema: { params: SourceParamSchema, querystring: SourcePartsQuerySchema },
  }, async ({ params, query, user }, reply) => {
    return reply.send({ success: true, data: await getSourcePartsService(params.id, params.sourceId, query, user) });
  });

  // PUT /api/assessments/:id/sources/:sourceId/choices: leave parts out, or bring them back
  f.put("/:id/sources/:sourceId/choices", {
    preHandler: requireInstructor(),
    schema: { params: SourceParamSchema, body: SourceChoicesSchema },
  }, async ({ params, body, user }, reply) => {
    await chooseSourcePartsService(params.id, params.sourceId, body, user);
    return reply.send({ success: true, message: body.use ? "Brought back." : "Left out." });
  });

  // POST /api/assessments/:id/sources/:sourceId/read-again
  f.post("/:id/sources/:sourceId/read-again", {
    preHandler: requireInstructor(),
    // Every call can be many paid AI requests.
    config: { rateLimit: perUserRateLimit(20) },
    schema: { params: SourceParamSchema },
  }, async ({ params, user }, reply) => {
    await readSourceAgainService(params.id, params.sourceId, user);
    return reply.send({ success: true, message: "Reading this source again." });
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
    const preview = await previewQuestionsService(
      request.params.id,
      request.query.language,
      user.id,
      user.role
    );
    return reply.send({ success: true, ...preview });
  });

  // POST /api/assessments/:id/preview-questions/replace
  f.post("/:id/preview-questions/replace", {
    preHandler: requireInstructor(),
    // Every call is a paid AI request.
    config: { rateLimit: perUserRateLimit(40) },
    schema: { params: IdParamSchema, body: ReplaceQuestionSchema },
  }, async ({ params, body, user }, reply) => {
    const data = await replaceQuestionService(params.id, body, user);
    return reply.send({ success: true, data });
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
    const { file, pageWarning, unprintable } = await generatePhysicalPaperService(
      request.params.id,
      request.body,
      user.id,
      user.role
    );
    if (pageWarning) {
      reply.header(PAGE_COVERAGE_WARNING_HEADER, encodeURIComponent(pageWarning));
    }
    if (unprintable.length > 0) {
      reply.header(UNPRINTABLE_TEXT_HEADER, encodeURIComponent(unprintable.slice(0, 20).join(" ")));
    }
    const { format } = request.body;
    reply.header("Content-Type", PAPER_CONTENT_TYPES[format]);
    reply.header("Content-Disposition", `attachment; filename="assessment-${request.params.id}.${format}"`);
    return reply.send(file);
  });
}
