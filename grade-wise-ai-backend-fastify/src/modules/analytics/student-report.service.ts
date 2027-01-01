/** All results of one student, for themselves and for the institute's report card. */
import { and, desc, eq, type SQL } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessments, exams, institutes, users } from "../../db/schema.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import { getExamSettings } from "../config/site-settings.js";
import { fromSource, getFigures, latestResults, percentageOf } from "./results.js";
import { visibleAttemptsOf } from "./shared.js";

const MAX_TO_STUDY = 5;

/** Only results that the student may see, whoever asks: a report card must not reveal the others. */
export async function getStudentReport(studentId: number, source: string, condition?: SQL) {
  const results = latestResults(and(visibleAttemptsOf(studentId), fromSource(source), condition));
  const [[student], { completed, grading, average, passRate }, rows] = await Promise.all([
    db.select({ name: users.name, signInName: signInNameColumn }).from(users).where(eq(users.id, studentId)).limit(1),
    getFigures(results),
    db
      .select({
        attemptId: results.attemptId,
        assessmentId: results.assessmentId,
        title: assessments.title,
        examTitle: exams.title,
        instructorName: users.name,
        instituteName: institutes.name,
        completedAt: results.completedAt,
        percentage: percentageOf(results),
        passPercent: results.passPercent,
        isGrading: results.isGrading,
      })
      .from(results)
      .innerJoin(assessments, eq(assessments.id, results.assessmentId))
      .innerJoin(users, eq(users.id, assessments.instructorId))
      .leftJoin(exams, eq(exams.id, assessments.examId))
      .leftJoin(institutes, eq(institutes.id, assessments.instituteId))
      .orderBy(desc(results.completedAt), desc(results.attemptId)),
  ]);
  const { weakPercent } = await getExamSettings();
  const known = rows.flatMap((row) => (row.percentage === null ? [] : [{ ...row, percentage: row.percentage }]));
  return {
    student: student ?? null,
    completed,
    grading,
    average,
    passRate,
    /** Newest first. */
    results: rows.map((row) => ({
      ...row,
      isPassed: row.percentage === null || row.passPercent === null ? null : row.percentage >= row.passPercent,
    })),
    /** Lowest first. */
    toStudy: known
      .filter(({ percentage }) => percentage < weakPercent)
      .sort((a, b) => a.percentage - b.percentage)
      .slice(0, MAX_TO_STUDY)
      .map(({ assessmentId, title, percentage }) => ({ assessmentId, title, percentage })),
  };
}
