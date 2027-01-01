/**
 * Every average, pass rate and progress line outside `exam-result.ts` is calculated here, so that
 * students, teachers, institutes and site admins always see the same numbers.
 */
import { and, asc, desc, eq, gte, isNull, sql, type SQL } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessmentAttempts, assessments, enrollments, generatedQuestions, studentAnswers } from "../../db/schema.js";
import type { Period } from "./analytics.schema.js";

/** Below this, a student should study the subject again, and may need help. */
export const LOW_SCORE_PERCENT = 60;

const PERIOD_DAYS: Record<Exclude<Period, "all">, number> = { "30d": 30, "90d": 90, "365d": 365 };
const MONTHS_SHOWN = 12;

export const inPeriod = (period: Period): SQL | undefined =>
  period === "all"
    ? undefined
    : gte(assessmentAttempts.completedAt, new Date(Date.now() - PERIOD_DAYS[period] * 24 * 60 * 60 * 1000));

/** For a `source` that `ReportQuerySchema` has checked. */
export function fromSource(source: string): SQL | undefined {
  if (source === "all") return undefined;
  if (source === "private") return isNull(assessments.instituteId);
  const [kind, id] = source.split("-");
  return kind === "institute"
    ? eq(assessments.instituteId, Number(id))
    : and(isNull(assessments.instituteId), eq(assessments.instructorId, Number(id)));
}

/**
 * The latest completed attempt of each student in each assessment, as a subquery. The marks to earn
 * are those of the attempt's own questions. `isGrading` means that its score is not final yet.
 */
export function latestResults(condition: SQL | undefined) {
  return db
    .selectDistinctOn([assessmentAttempts.studentId, assessmentAttempts.assessmentId], {
      attemptId: assessmentAttempts.id,
      studentId: assessmentAttempts.studentId,
      assessmentId: assessmentAttempts.assessmentId,
      completedAt: assessmentAttempts.completedAt,
      score: assessmentAttempts.score,
      teacherId: assessments.instructorId,
      instituteId: assessments.instituteId,
      passPercent: assessments.passPercent,
      classId: enrollments.classId,
      totalMarks: sql<number>`(select coalesce(sum(${generatedQuestions.positiveMarks}), 0)::float
        from ${generatedQuestions} where ${generatedQuestions.attemptId} = ${assessmentAttempts.id})`.as("result_marks"),
      isGrading: sql<boolean>`exists (select 1 from ${studentAnswers}
        where ${studentAnswers.attemptId} = ${assessmentAttempts.id} and ${studentAnswers.isCorrect} is null)`.as("result_is_grading"),
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId))
    .leftJoin(
      enrollments,
      and(eq(enrollments.assessmentId, assessmentAttempts.assessmentId), eq(enrollments.studentId, assessmentAttempts.studentId))
    )
    .where(and(eq(assessmentAttempts.status, "completed"), condition))
    .orderBy(
      assessmentAttempts.studentId,
      assessmentAttempts.assessmentId,
      desc(assessmentAttempts.completedAt),
      desc(assessmentAttempts.id)
    )
    .as("results");
}
export type Results = ReturnType<typeof latestResults>;

/** From 0 to 100. Null while it is being graded, and for exams without marks to earn. */
export const percentageOf = (results: Results) =>
  sql<number | null>`case when not ${results.isGrading} and ${results.totalMarks} > 0 then
    round(least(100, greatest(0, coalesce(${results.score}, 0)::float / ${results.totalMarks} * 100))::numeric, 2)::float end`;

export interface Figures {
  /** Finished assessments, each student and assessment once. */
  completed: number;
  studentCount: number;
  grading: number;
  average: number | null;
  /** Percentage of the results that passed. Null when no assessment has a pass mark. */
  passRate: number | null;
}

export const averageOf = (results: Results) =>
  sql<number | null>`round(avg(${percentageOf(results)})::numeric, 2)::float`;

/** The columns of `Figures`, for any grouping of the results. */
export function figureColumns(results: Results) {
  const percentage = percentageOf(results);
  return {
    completed: sql<number>`count(*)::int`,
    studentCount: sql<number>`count(distinct ${results.studentId})::int`,
    grading: sql<number>`(count(*) filter (where ${results.isGrading}))::int`,
    average: averageOf(results),
    passRate: sql<number | null>`round(100.0 * count(*) filter (where ${percentage} >= ${results.passPercent})
      / nullif(count(*) filter (where ${percentage} is not null and ${results.passPercent} is not null), 0), 1)::float`,
  };
}

const NO_FIGURES: Figures = { completed: 0, studentCount: 0, grading: 0, average: null, passRate: null };

export async function getFigures(results: Results): Promise<Figures> {
  const [row] = await db.select(figureColumns(results)).from(results);
  return row ?? NO_FIGURES;
}

/** The average of each month that has results, oldest first. */
export async function getMonthlyProgress(results: Results): Promise<Array<{ month: string; average: number; completed: number }>> {
  const month = sql<string>`to_char(${results.completedAt}, 'YYYY-MM')`;
  const rows = await db
    .select({ month, average: averageOf(results), completed: sql<number>`count(*)::int` })
    .from(results)
    // By position: the format is a parameter, so repeating the expression would not be the same one.
    .groupBy(sql`1`)
    .orderBy(sql`1 desc`)
    .limit(MONTHS_SHOWN);
  return rows.flatMap((row) => (row.average === null ? [] : [{ ...row, average: row.average }])).reverse();
}

/** `rows` with the figures that belong to them, or zeros. */
export function withFigures<Row, Key>(rows: Row[], figures: Array<Figures & { key: Key }>, getKey: (row: Row) => Key): Array<Row & Figures> {
  const byKey = new Map(figures.map(({ key, ...own }) => [key, own]));
  return rows.map((row) => ({ ...row, ...(byKey.get(getKey(row)) ?? NO_FIGURES) }));
}

/**
 * The question types where students lose most marks, by assessment. Single questions cannot be
 * compared: every student gets questions of their own.
 */
export async function getWeakestQuestionTypes(results: Results, limit = 8) {
  const share = sql<number>`round((100 * sum(greatest(coalesce(${studentAnswers.score}, 0), 0)) / sum(${generatedQuestions.positiveMarks}))::numeric, 1)::float`;
  const rows = await db
    .select({
      assessmentId: assessments.id,
      title: assessments.title,
      questionType: generatedQuestions.questionType,
      questions: sql<number>`count(*)::int`,
      percentage: share,
    })
    .from(results)
    .innerJoin(assessments, eq(assessments.id, results.assessmentId))
    .innerJoin(generatedQuestions, eq(generatedQuestions.attemptId, results.attemptId))
    .leftJoin(studentAnswers, eq(studentAnswers.questionId, generatedQuestions.id))
    .where(sql`not ${results.isGrading}`)
    .groupBy(assessments.id, generatedQuestions.questionType)
    .having(sql`sum(${generatedQuestions.positiveMarks}) > 0`)
    .orderBy(asc(share), asc(assessments.title))
    .limit(limit);
  return rows.filter(({ percentage }) => percentage < 100);
}
