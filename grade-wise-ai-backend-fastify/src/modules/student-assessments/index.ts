import { perUserRateLimit } from "../../plugins/rate-limit.js";
import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { authenticate } from "../../hooks/authenticate.js";
import { authorize } from "../../hooks/authorize.js";
import { toHttpError } from "../../utils/errors.js";
import {
  AssessmentIdParamSchema,
  SubmissionIdParamSchema,
} from "../../schemas/common.js";
import {
  StartAssessmentSchema,
  SubmitAssessmentSchema,
  AttemptStatusParamSchema,
  TestGeminiKeySchema,
  SaveStudentGeminiKeySchema,
} from "./student-assessments.schema.js";
import {
  startAssessmentService,
  submitAssessmentService,
  getSubmissionDetailsService,
  getAssessmentGenerationStatusService,
} from "./student-assessments.service.js";
import {
  testGeminiApiKey,
  getUserGeminiKeyStatus,
  saveUserGeminiKey,
  removeUserGeminiKey,
} from "../config/byok.service.js";

export default async function studentAssessmentsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  // POST /api/taking/assessments/:assessmentId/start
  f.post("/assessments/:assessmentId/start", {
    preHandler: [authenticate, authorize("student")],
    // Each start can begin a paid AI run; reopening an exam also counts.
    config: { rateLimit: perUserRateLimit(20, "15 minutes") },
    schema: {
      params: AssessmentIdParamSchema,
      body: StartAssessmentSchema,
    },
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number };
      const data = await startAssessmentService(
        user.id,
        request.params.assessmentId,
        request.body.language
      );
      return reply.send({ success: true, data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // POST /api/taking/byok/test — verify an ephemeral Gemini key without storing it.
  f.post("/byok/test", {
    preHandler: [authenticate, authorize("student")],
    config: { rateLimit: { max: 20, timeWindow: "15 minutes" } },
    schema: { body: TestGeminiKeySchema },
  }, async (request, reply) => {
    try {
      const result = await testGeminiApiKey(request.body.apiKey, request.body.model);
      return reply.send({ success: true, data: result });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // GET /api/taking/byok/key — boolean status of the student's saved Gemini key.
  f.get("/byok/key", {
    preHandler: [authenticate, authorize("student")],
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number };
      const data = await getUserGeminiKeyStatus(user.id);
      return reply.send({ success: true, data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // PUT /api/taking/byok/key — encrypt and save the student's Gemini key for
  // future submissions. Only { hasGeminiApiKey } is returned; never plaintext.
  f.put("/byok/key", {
    preHandler: [authenticate, authorize("student")],
    config: { rateLimit: { max: 20, timeWindow: "15 minutes" } },
    schema: { body: SaveStudentGeminiKeySchema },
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number };
      const data = await saveUserGeminiKey(user.id, request.body.apiKey);
      return reply.send({ success: true, message: "Gemini API key saved.", data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // DELETE /api/taking/byok/key — remove the student's saved Gemini key.
  f.delete("/byok/key", {
    preHandler: [authenticate, authorize("student")],
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number };
      const data = await removeUserGeminiKey(user.id);
      return reply.send({ success: true, data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // POST /api/taking/assessments/:assessmentId/submit
  f.post("/assessments/:assessmentId/submit", {
    preHandler: [authenticate, authorize("student")],
    schema: {
      params: AssessmentIdParamSchema,
      body: SubmitAssessmentSchema,
    },
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number };
      const data = await submitAssessmentService(
        user.id,
        request.params.assessmentId,
        request.body.attemptId,
        request.body.answers,
        request.body.byok
      );
      return reply.send({ success: true, data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // GET /api/taking/assessments/:assessmentId/attempts/:attemptId/status
  f.get("/assessments/:assessmentId/attempts/:attemptId/status", {
    preHandler: [authenticate, authorize("student")],
    schema: {
      params: AttemptStatusParamSchema,
    },
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number };
      const data = await getAssessmentGenerationStatusService(
        user.id,
        request.params.assessmentId,
        request.params.attemptId
      );
      return reply.send({ success: true, data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });

  // GET /api/taking/submissions/:submissionId
  f.get("/submissions/:submissionId", {
    preHandler: [authenticate],
    schema: { params: SubmissionIdParamSchema },
  }, async (request, reply) => {
    try {
      const user = request.user as { id: number; role: string };
      const data = await getSubmissionDetailsService(
        user.id,
        request.params.submissionId,
        user.role
      );
      return reply.send({ success: true, data });
    } catch (err) {
      const { statusCode, message } = toHttpError(err);
      return reply.code(statusCode).send({ success: false, message });
    }
  });
}
