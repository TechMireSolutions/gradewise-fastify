/** What an institute's owner and admins see: its own assessments, never the private ones of its people. */
import { and, asc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessments, enrollments, instituteMembers, users } from "../../db/schema.js";
import { NotFoundError } from "../../utils/errors.js";
import type { InstituteAnalyticsQuery } from "../analytics/analytics.schema.js";
import { byAssessment, byClass, byStudent } from "../analytics/breakdowns.js";
import { figureColumns, getFigures, getMonthlyProgress, inPeriod, latestResults, type Results } from "../analytics/results.js";
import { isStudentAttempt } from "../analytics/shared.js";
import { getStudentReport } from "../analytics/student-report.service.js";
import { getNewestExams, getStudentExams } from "../exams/exam-results.service.js";
import { requireInstituteManager, type Requester } from "./institute-access.js";

const byTeacher = (results: Results) =>
  db
    .select({ id: users.id, name: users.name, ...figureColumns(results) })
    .from(results)
    .innerJoin(users, eq(users.id, results.teacherId))
    .groupBy(users.id)
    .orderBy(asc(users.name), asc(users.id));

export async function getInstituteAnalyticsService(
  instituteId: number,
  { period, classId }: InstituteAnalyticsQuery,
  requester: Requester
) {
  await requireInstituteManager(instituteId, requester);
  const results = latestResults(
    and(
      eq(assessments.instituteId, instituteId),
      isStudentAttempt,
      inPeriod(period),
      classId ? eq(enrollments.classId, classId) : undefined
    )
  );
  const [figures, progress, ownAssessments, classes, teachers, students, exams] = await Promise.all([
    getFigures(results),
    getMonthlyProgress(results),
    byAssessment(results),
    byClass(results),
    byTeacher(results),
    byStudent(results),
    getNewestExams(instituteId, classId),
  ]);
  return { ...figures, progress, exams, assessments: ownAssessments, classes, teachers, students };
}

/** The report card of someone who is or was a student here, with this institute's results only. */
export async function getInstituteStudentReportService(instituteId: number, studentId: number, requester: Requester) {
  await requireInstituteManager(instituteId, requester);
  const [member] = await db
    .select({ rollNumber: instituteMembers.rollNumber })
    .from(instituteMembers)
    .where(
      and(
        eq(instituteMembers.instituteId, instituteId),
        eq(instituteMembers.userId, studentId),
        eq(instituteMembers.role, "student")
      )
    )
    .limit(1);
  if (!member) throw new NotFoundError("Student");
  const [report, exams] = await Promise.all([
    getStudentReport(studentId, `institute-${instituteId}`, isStudentAttempt),
    getStudentExams(studentId, instituteId),
  ]);
  return { ...report, exams };
}
