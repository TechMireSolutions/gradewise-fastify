import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireInstructor } from "../../hooks/guards.js";
import { AssessmentScopeQuerySchema } from "../../schemas/common.js";
import {
  AssessmentIdParamsSchema,
  AssessmentStudentParamsSchema,
} from "./instructor-analytics.schema.js";
import {
  getInstructorOverview,
  getExecutedAssessments,
  getAssessmentStudents,
  getStudentAttemptQuestions,
} from "./instructor-analytics.service.js";

export default async function instructorAnalyticsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.get("/", {
    preHandler: requireInstructor(),
  }, async (request, reply) => {
    const user = request.user;
    const data = await getInstructorOverview(user.id);
    return reply.send({ success: true, data });
  });

  f.get("/assessments", {
    preHandler: requireInstructor(),
    schema: { querystring: AssessmentScopeQuerySchema },
  }, async (request, reply) => {
    const data = await getExecutedAssessments(request.query.scope, request.user);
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
}
