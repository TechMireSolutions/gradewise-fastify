import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireSignIn, requireStudent } from "../../hooks/guards.js";
import { perIpRateLimit, perUserRateLimit } from "../../plugins/rate-limit.js";
import {
  AssessmentIdParamSchema,
  SubmissionIdParamSchema,
} from "../../schemas/common.js";
import {
  StartAssessmentSchema,
  SubmitAssessmentSchema,
  AttemptStatusParamSchema,
  TestGeminiKeySchema,
} from "./student-assessments.schema.js";
import {
  startAssessmentService,
  submitAssessmentService,
  getSubmissionDetailsService,
  getAssessmentGenerationStatusService,
} from "./student-assessments.service.js";
import { testGeminiApiKey } from "../config/byok.service.js";
import { registerGeminiKeyRoutes } from "../config/gemini-key-routes.js";

export default async function studentAssessmentsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  // POST /api/taking/assessments/:assessmentId/start
  f.post("/assessments/:assessmentId/start", {
    preHandler: requireStudent(),
    // Each start can begin a paid AI run; reopening an exam also counts.
    config: { rateLimit: perUserRateLimit(20) },
    schema: {
      params: AssessmentIdParamSchema,
      body: StartAssessmentSchema,
    },
  }, async (request, reply) => {
    const user = request.user;
    const data = await startAssessmentService(
      user.id,
      request.params.assessmentId,
      request.body.language,
      user.role
    );
    return reply.send({ success: true, data });
  });

  // POST /api/taking/byok/test — verify an ephemeral Gemini key without storing it.
  f.post("/byok/test", {
    preHandler: requireStudent(),
    config: { rateLimit: perIpRateLimit(20) },
    schema: { body: TestGeminiKeySchema },
  }, async (request, reply) => {
    const result = await testGeminiApiKey(request.body.apiKey, request.body.model);
    return reply.send({ success: true, data: result });
  });

  // GET, PUT and DELETE /api/taking/byok/key, and POST …/test: the student's saved key for grading.
  registerGeminiKeyRoutes(app, { path: "/byok/key", guard: requireStudent });

  // POST /api/taking/assessments/:assessmentId/submit
  f.post("/assessments/:assessmentId/submit", {
    preHandler: requireStudent(),
    schema: {
      params: AssessmentIdParamSchema,
      body: SubmitAssessmentSchema,
    },
  }, async (request, reply) => {
    const user = request.user;
    const data = await submitAssessmentService(
      user.id,
      request.params.assessmentId,
      request.body.attemptId,
      request.body.answers,
      request.body.byok
    );
    return reply.send({ success: true, data });
  });

  // GET /api/taking/assessments/:assessmentId/attempts/:attemptId/status
  f.get("/assessments/:assessmentId/attempts/:attemptId/status", {
    preHandler: requireStudent(),
    schema: {
      params: AttemptStatusParamSchema,
    },
  }, async (request, reply) => {
    const user = request.user;
    const data = await getAssessmentGenerationStatusService(
      user.id,
      request.params.assessmentId,
      request.params.attemptId
    );
    return reply.send({ success: true, data });
  });

  // GET /api/taking/submissions/:submissionId
  f.get("/submissions/:submissionId", {
    preHandler: requireSignIn(),
    schema: { params: SubmissionIdParamSchema },
  }, async (request, reply) => {
    const user = request.user;
    const data = await getSubmissionDetailsService(
      user.id,
      request.params.submissionId,
      user.role
    );
    return reply.send({ success: true, data });
  });
}
