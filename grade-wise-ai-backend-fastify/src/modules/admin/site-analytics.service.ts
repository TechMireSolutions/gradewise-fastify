/** Results of the whole site by institute and by teacher, for site admins. */
import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessments, institutes, users } from "../../db/schema.js";
import type { Period } from "../analytics/analytics.schema.js";
import { figureColumns, getFigures, getMonthlyProgress, inPeriod, latestResults, withFigures } from "../analytics/results.js";
import { isStudentAttempt } from "../analytics/shared.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import { visibleTo } from "./admin.service.js";

const assessmentCount = sql<number>`count(${assessments.id})::int`;

export async function getSiteAnalyticsService(period: Period, requesterRole: string) {
  const results = latestResults(and(isStudentAttempt, inPeriod(period)));
  const [figures, progress, instituteRows, privateCount, teacherRows, instituteFigures, teacherFigures] = await Promise.all([
    getFigures(results),
    getMonthlyProgress(results),
    db
      .select({ id: institutes.id, name: institutes.name, assessments: assessmentCount })
      .from(institutes)
      .leftJoin(assessments, eq(assessments.instituteId, institutes.id))
      .groupBy(institutes.id)
      .orderBy(asc(institutes.name)),
    db.$count(assessments, sql`${assessments.instituteId} is null`),
    db
      .select({ id: users.id, name: users.name, signInName: signInNameColumn, assessments: assessmentCount })
      .from(users)
      .innerJoin(assessments, eq(assessments.instructorId, users.id))
      .where(visibleTo(requesterRole))
      .groupBy(users.id)
      .orderBy(asc(users.name), asc(users.id)),
    db.select({ key: results.instituteId, ...figureColumns(results) }).from(results).groupBy(results.instituteId),
    db.select({ key: results.teacherId, ...figureColumns(results) }).from(results).groupBy(results.teacherId),
  ]);
  return {
    ...figures,
    progress,
    /** The last row, without an id, is everything private. */
    institutes: withFigures<{ id: number | null; name: string | null; assessments: number }, number | null>(
      [...instituteRows, { id: null, name: null, assessments: privateCount }],
      instituteFigures,
      ({ id }) => id
    ),
    teachers: withFigures(teacherRows, teacherFigures, ({ id }) => id),
  };
}
