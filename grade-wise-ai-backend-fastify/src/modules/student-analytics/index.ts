import type { FastifyInstance } from "fastify";
import type { ZodTypeProvider } from "fastify-type-provider-zod";
import { requireSignIn, requireStudent } from "../../hooks/guards.js";
import { IdParamSchema } from "../../schemas/common.js";
import { ReportQuerySchema } from "../analytics/analytics.schema.js";
import { getStudentReport } from "../analytics/student-report.service.js";
import { getStudentExams } from "../exams/exam-results.service.js";
import {
  getStudentAssessments,
  getStudentAssessmentDetail,
  getStudentAssessmentQuestions,
} from "./student-analytics.service.js";

export default async function studentAnalyticsModule(app: FastifyInstance) {
  const f = app.withTypeProvider<ZodTypeProvider>();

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

  /** The average and every result. `source` narrows it to one institute or private teacher. */
  f.get("/report", {
    preHandler: requireStudent(),
    schema: { querystring: ReportQuerySchema },
  }, async ({ user, query }, reply) =>
    reply.send({ success: true, data: await getStudentReport(user.id, query.source) })
  );
}
