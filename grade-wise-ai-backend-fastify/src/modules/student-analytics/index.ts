import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireSignIn, requireStudent } from "../../hooks/guards.js";
import { IdParamSchema } from "../../schemas/common.js";
import { getStudentExams } from "../exams/exam-results.service.js";
import { StudentPerformanceQuerySchema } from "./student-analytics.schema.js";
import {
  getStudentOverview,
  getStudentAssessments,
  getStudentPerformance,
  getStudentAssessmentDetail,
  getStudentAssessmentQuestions,
  getStudentReport,
  getStudentRecommendations,
} from "./student-analytics.service.js";

export default async function studentAnalyticsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

  f.get("/overview", { preHandler: requireSignIn() }, async (request, reply) => {
    const user = request.user;
    const data = await getStudentOverview(user.id);
    return reply.send({ success: true, data });
  });

  f.get("/assessments", {
    preHandler: requireStudent(),
  }, async (request, reply) => {
    const user = request.user;
    const data = await getStudentAssessments(user.id);
    return reply.send({ success: true, data });
  });

  f.get("/exams", { preHandler: requireStudent() }, async ({ user }, reply) =>
    reply.send({ success: true, data: await getStudentExams(user.id) })
  );

  f.get("/performance", {
    preHandler: requireSignIn(),
    schema: {
      querystring: StudentPerformanceQuerySchema,
    },
  }, async (request, reply) => {
    const user = request.user;
    const data = await getStudentPerformance(user.id, request.query.timeRange);
    return reply.send({ success: true, data });
  });

  f.get("/assessment/:id", {
    preHandler: requireSignIn(),
    schema: { params: IdParamSchema },
  }, async (request, reply) => {
    const user = request.user;
    const data = await getStudentAssessmentDetail(user.id, request.params.id);
    return reply.send({ success: true, data });
  });

  f.get("/assessment/:id/questions", {
    preHandler: requireSignIn(),
    schema: { params: IdParamSchema },
  }, async (request, reply) => {
    const user = request.user;
    const data = await getStudentAssessmentQuestions(user.id, request.params.id);
    return reply.send({ success: true, data });
  });

  f.get("/report", { preHandler: requireSignIn() }, async (request, reply) => {
    const user = request.user;
    const data = await getStudentReport(user.id);
    return reply.send({ success: true, data });
  });

  f.get("/recommendations", { preHandler: requireSignIn() }, async (request, reply) => {
    const user = request.user;
    const data = await getStudentRecommendations(user.id);
    return reply.send({ success: true, data });
  });
}
