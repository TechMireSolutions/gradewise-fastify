import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor } from "../../hooks/guards.js";
import { AnalyticsQuerySchema } from "../analytics/analytics.schema.js";
import { AssessmentScopeQuerySchema } from "../../schemas/common.js";
import {
  AssessmentIdParamsSchema,
  AssessmentStudentParamsSchema,
  AttemptQuestionParamsSchema,
  ChangeMarkSchema,
} from "./instructor-analytics.schema.js";
import {
  getInstructorOverview,
  getExecutedAssessments,
  getAssessmentStudents,
  getStudentAttemptQuestions,
} from "./instructor-analytics.service.js";
import { confirmMarkService, getAnswersToReview } from "./answer-reviews.service.js";
import { changeMarkService } from "./mark-change.service.js";
import { getTeacherSummary } from "./teacher-summary.service.js";

export default async function instructorAnalyticsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.get("/", {
    preHandler: requireInstructor(),
  }, async (request, reply) => {
    const user = request.user;
    const data = await getInstructorOverview(user.id);
    return reply.send({ success: true, data });
  });

  /** Averages and progress of the requester's own assessments. */
  f.get("/summary", {
    preHandler: requireInstructor(),
    schema: { querystring: AnalyticsQuerySchema },
  }, async ({ query, user }, reply) =>
    reply.send({ success: true, data: await getTeacherSummary(query, user) })
  );

  f.get("/assessments", {
    preHandler: requireInstructor(),
    schema: { querystring: AssessmentScopeQuerySchema },
  }, async (request, reply) => {
    const data = await getExecutedAssessments(request.query, request.user);
    return reply.send({ success: true, data });
  });

  f.get("/assessment/:id/students", {
    preHandler: requireInstructor(),
    schema: { params: AssessmentIdParamsSchema },
  }, async (request, reply) => {
    const user = request.user;
    const data = await getAssessmentStudents(request.params.id, user.id, user.role);
    return reply.send({ success: true, data });
  });

  f.get("/assessment/:id/student/:studentId/questions", {
    preHandler: requireInstructor(),
    schema: { params: AssessmentStudentParamsSchema },
  }, async (request, reply) => {
    const user = request.user;
    const data = await getStudentAttemptQuestions(
      request.params.id,
      request.params.studentId,
      user.id,
      user.role
    );
    return reply.send({ success: true, data });
  });

  /** The long answers that wait for a teacher. */
  f.get("/assessment/:id/reviews", {
    preHandler: requireInstructor(),
    schema: { params: AssessmentIdParamsSchema },
  }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await getAnswersToReview(params.id, user) })
  );

  /** Keeps the AI's mark for a long answer. */
  f.post("/attempts/:attemptId/questions/:questionId/review", {
    preHandler: requireInstructor(),
    schema: { params: AttemptQuestionParamsSchema },
  }, async ({ params, user }, reply) =>
    reply.send({ success: true, data: await confirmMarkService(params.attemptId, params.questionId, user) })
  );

  /** Replaces the mark of one answer. */
  f.put("/attempts/:attemptId/questions/:questionId/mark", {
    preHandler: requireInstructor(),
    schema: { params: AttemptQuestionParamsSchema, body: ChangeMarkSchema },
  }, async ({ params, body, user }, reply) =>
    reply.send({ success: true, data: await changeMarkService(params.attemptId, params.questionId, body, user) })
  );
}
