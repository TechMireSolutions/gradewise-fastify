/** What a teacher sees of their own assessments, private and in their institutes. */
import { and, eq, isNull, ne, or, sql } from "drizzle-orm";
import { isAdminRole } from "../../constants/roles.js";
import { db } from "../../db/index.js";
import { assessments, instituteMembers } from "../../db/schema.js";
import type { AnalyticsQuery } from "../analytics/analytics.schema.js";
import { byAssessment, byClass, needingHelp } from "../analytics/breakdowns.js";
import { fromSource, getFigures, getMonthlyProgress, getWeakestQuestionTypes, inPeriod, latestResults } from "../analytics/results.js";
import { isStudentAttempt } from "../analytics/shared.js";
import { getExamSettings } from "../config/site-settings.js";
import { isActiveMember, type Requester } from "../institutes/institute-access.js";

/** Someone who left an institute sees nothing of it, as in `decideAssessmentAccess`. */
const stillWorksThere = (userId: number) =>
  or(
    isNull(assessments.instituteId),
    sql`${assessments.instituteId} in ${db
      .select({ id: instituteMembers.instituteId })
      .from(instituteMembers)
      .where(and(eq(instituteMembers.userId, userId), ne(instituteMembers.role, "student"), isActiveMember))}`
  );

export async function getTeacherSummary({ source, period }: AnalyticsQuery, requester: Requester) {
  const results = latestResults(
    and(
      eq(assessments.instructorId, requester.id),
      isAdminRole(requester.role) ? undefined : stillWorksThere(requester.id),
      isStudentAttempt,
      fromSource(source),
      inPeriod(period)
    )
  );
  const { weakPercent } = await getExamSettings();
  const [figures, progress, ownAssessments, classes, weakest, students] = await Promise.all([
    getFigures(results),
    getMonthlyProgress(results),
    byAssessment(results),
    byClass(results),
    getWeakestQuestionTypes(results),
    needingHelp(results, weakPercent),
  ]);
  return { ...figures, progress, assessments: ownAssessments, classes, weakest, needingHelp: students };
}
