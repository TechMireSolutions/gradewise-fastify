import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  enrollments,
  exams,
  generatedQuestions,
  institutes,
  questionBlocks,
  studentAnswers,
  users,
} from "../../db/schema.js";
import { eq, and, sql, desc, gte, inArray, type SQL } from "drizzle-orm";
import { examWindowColumns } from "../assessments/exam-window.js";
import { computeAttemptPercentage, roundScore } from "../../utils/scores.js";
import {
  completedAttemptPercentageAvgSql,
  completedAttemptsOf,
  getAttemptQuestionsWithAnswers,
  getCompletedAttempt,
  hasVisibleResult,
  visibleAttemptsOf,
  timeRangeCutoff,
} from "../analytics/shared.js";

export async function getStudentOverview(studentId: number) {
  const [enrolled] = await db
    .select({ count: sql<number>`count(distinct ${enrollments.assessmentId})` })
    .from(enrollments)
    .where(eq(enrollments.studentId, studentId));

  const [attemptStats] = await db
    .select({
      avgScore: completedAttemptPercentageAvgSql(),
    })
    .from(assessmentAttempts)
    .where(visibleAttemptsOf(studentId));

  const completed = await db.$count(assessmentAttempts, completedAttemptsOf(studentId));

  const recentAttempts = await db
    .select({
      assessmentId: assessments.id,
      title: assessments.title,
      score: assessmentAttempts.score,
      completedAt: assessmentAttempts.completedAt,
      status: assessmentAttempts.status,
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
    .where(visibleAttemptsOf(studentId))
    .orderBy(desc(assessmentAttempts.completedAt))
    .limit(5);

  return {
    totalEnrolled: Number(enrolled?.count ?? 0),
    completedAssessments: completed,
    averageScore: roundScore(attemptStats?.avgScore),
    recentAttempts,
  };
}

export function summarizeAssessmentAttempts(
  list: Array<{
    id: number;
    status: string;
    score: string | null;
    completedAt: Date | null;
    isVisible?: boolean;
  }>,
  maxAttempts: number,
  expiredAbandonedIds: Set<number>
) {
  const completedList = list.filter((a) => a.status === "completed");
  const expiredAbandonedCount = list.filter(
    (a) => a.status === "abandoned" && expiredAbandonedIds.has(a.id)
  ).length;
  const attemptsUsed = completedList.length + expiredAbandonedCount;
  const pending = list.find((a) => a.status === "pending");
  const latestCompleted = completedList[0];
  const hasPendingAttempt = Boolean(pending);
  const isLocked = !hasPendingAttempt && attemptsUsed >= maxAttempts;

  return {
    attemptsUsed,
    hasPendingAttempt,
    isLocked,
    status: hasPendingAttempt ? "pending" : (latestCompleted?.status ?? null),
    score: latestCompleted?.isVisible === false ? null : (latestCompleted?.score ?? null),
    /** Handed in, but the results are not released yet. */
    isResultHidden: latestCompleted?.isVisible === false,
    completedAt: latestCompleted?.completedAt ?? null,
    attemptId: latestCompleted?.id ?? pending?.id ?? null,
  };
}

/** How many questions an attempt will have and how long it lasts, from the question blocks. */
export function examLengthColumns() {
  const sumOverBlocks = (value: SQL) =>
    sql<number>`(select coalesce(sum(${value}), 0) from ${questionBlocks} where ${questionBlocks.assessmentId} = ${assessments.id})`;
  return {
    questionCount: sumOverBlocks(sql`${questionBlocks.questionCount}`),
    durationSeconds: sumOverBlocks(sql`${questionBlocks.questionCount} * ${questionBlocks.durationPerQuestion}`),
  };
}

/** Zero once the moment has passed, and null when there is none. */
const secondsUntil = (moment: Date | null, now: number): number | null =>
  moment && Math.max(0, Math.ceil((moment.getTime() - now) / 1000));

export async function getStudentAssessments(studentId: number) {
  const enrolled = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      maxAttempts: assessments.maxAttempts,
      enrolledAt: enrollments.enrolledAt,
      /** Whose exam it is: a private teacher's, or an institute's. */
      instructorName: users.name,
      instituteId: assessments.instituteId,
      instituteName: institutes.name,
      examTitle: exams.title,
      isReady: assessments.isReady,
      ...examWindowColumns,
      ...examLengthColumns(),
    })
    .from(enrollments)
    .innerJoin(assessments, eq(enrollments.assessmentId, assessments.id))
    .innerJoin(users, eq(users.id, assessments.instructorId))
    .leftJoin(institutes, eq(institutes.id, assessments.instituteId))
    .leftJoin(exams, eq(exams.id, assessments.examId))
    .where(eq(enrollments.studentId, studentId))
    .orderBy(desc(enrollments.enrolledAt));

  if (enrolled.length === 0) return [];

  const attempts = await db
    .select({
      id: assessmentAttempts.id,
      assessmentId: assessmentAttempts.assessmentId,
      status: assessmentAttempts.status,
      score: assessmentAttempts.score,
      completedAt: assessmentAttempts.completedAt,
      startedAt: assessmentAttempts.startedAt,
      isVisible: hasVisibleResult,
    })
    .from(assessmentAttempts)
    .where(eq(assessmentAttempts.studentId, studentId))
    .orderBy(desc(assessmentAttempts.startedAt), desc(assessmentAttempts.id));

  // Distinguish expired abandoned attempts (which have generated questions and
  // consume a retry) from failed-generation abandoned attempts (which have none).
  const abandonedIds = attempts.filter((a) => a.status === "abandoned").map((a) => a.id);
  const expiredAbandonedIds = new Set<number>();
  if (abandonedIds.length > 0) {
    const rows = await db
      .selectDistinct({ attemptId: generatedQuestions.attemptId })
      .from(generatedQuestions)
      .where(inArray(generatedQuestions.attemptId, abandonedIds));
    for (const row of rows) {
      expiredAbandonedIds.add(row.attemptId);
    }
  }

  const attemptsByAssessment = new Map<number, typeof attempts>();
  for (const attempt of attempts) {
    const list = attemptsByAssessment.get(attempt.assessmentId) ?? [];
    list.push(attempt);
    attemptsByAssessment.set(attempt.assessmentId, list);
  }

  const now = Date.now();
  return enrolled.map((row) => {
    const list = attemptsByAssessment.get(row.id) ?? [];
    const maxAttempts = row.maxAttempts ?? 1;
    const summary = summarizeAssessmentAttempts(list, maxAttempts, expiredAbandonedIds);

    return {
      id: row.id,
      title: row.title,
      instructorName: row.instructorName,
      instituteId: row.instituteId,
      instituteName: row.instituteName,
      examTitle: row.examTitle,
      isReady: row.isReady,
      enrolledAt: row.enrolledAt,
      maxAttempts,
      questionCount: Number(row.questionCount ?? 0),
      durationSeconds: Number(row.durationSeconds ?? 0),
      opensAt: row.opensAt,
      closesAt: row.closesAt,
      endsAtClose: row.endsAtClose,
      // The clock of the student's computer may be wrong, so waiting is counted from here.
      opensInSeconds: secondsUntil(row.opensAt, now),
      closesInSeconds: secondsUntil(row.closesAt, now),
      ...summary,
    };
  });
}

export async function getStudentPerformance(studentId: number, timeRange = "30d") {
  const cutoff = timeRangeCutoff(timeRange);
  const completed = visibleAttemptsOf(studentId);

  return db
    .select({
      title: assessments.title,
      score: assessmentAttempts.score,
      completedAt: assessmentAttempts.completedAt,
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
    .where(cutoff ? and(completed, gte(assessmentAttempts.completedAt, cutoff)) : completed)
    .orderBy(assessmentAttempts.completedAt)
    .limit(50);
}

export async function getStudentAssessmentDetail(studentId: number, assessmentId: number) {
  const attempt = await getCompletedAttempt(assessmentId, studentId, visibleAttemptsOf(studentId));
  // Only these columns: the prompt and source links reveal what the next
  // attempt will ask.
  const [assessment] = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      language: assessments.language,
      maxAttempts: assessments.maxAttempts,
    })
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);

  return { assessment: assessment ?? null, attempt };
}

export async function getStudentAssessmentQuestions(studentId: number, assessmentId: number) {
  const attempt = await getCompletedAttempt(assessmentId, studentId, visibleAttemptsOf(studentId));
  return getAttemptQuestionsWithAnswers(attempt.id);
}

export async function getStudentReport(studentId: number) {
  const attempts = await db
    .select({
      title: assessments.title,
      score: assessmentAttempts.score,
      completedAt: assessmentAttempts.completedAt,
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
    .where(visibleAttemptsOf(studentId))
    .orderBy(desc(assessmentAttempts.completedAt));

  const totalScore = attempts.reduce((sum, a) => sum + Number(a.score ?? 0), 0);
  const avgScore = attempts.length > 0 ? totalScore / attempts.length : 0;

  return {
    totalAttempts: attempts.length,
    averageScore: roundScore(avgScore),
    attempts,
  };
}

/** Keeps the first row of each assessment, so sort the newest attempts first. */
export function latestPerAssessment<T extends { assessmentId: number }>(attempts: T[]): T[] {
  const seen = new Set<number>();
  return attempts.filter(({ assessmentId }) => !seen.has(assessmentId) && seen.add(assessmentId));
}

/**
 * Assessments to study again: those whose latest attempt scored under 60%. Attempts
 * still being graded are left out, because their score is not final.
 */
export async function getStudentRecommendations(studentId: number) {
  const attempts = await db
    .select({
      attemptId: assessmentAttempts.id,
      assessmentId: assessmentAttempts.assessmentId,
      title: assessments.title,
      score: assessmentAttempts.score,
      isGrading: sql<boolean>`exists (
        select 1 from ${studentAnswers}
        where ${studentAnswers.attemptId} = ${assessmentAttempts.id} and ${studentAnswers.isCorrect} is null
      )`,
      totalPossibleMarks: sql<number>`coalesce(sum(cast(${generatedQuestions.positiveMarks} as float)), 0)`,
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
    .innerJoin(generatedQuestions, eq(generatedQuestions.attemptId, assessmentAttempts.id))
    .where(visibleAttemptsOf(studentId))
    .groupBy(assessmentAttempts.id, assessments.title, assessmentAttempts.score)
    .orderBy(desc(assessmentAttempts.completedAt), desc(assessmentAttempts.id));

  const weakTopics = latestPerAssessment(attempts)
    .filter((t) => !t.isGrading)
    .map((t) => {
      const totalPossibleMarks = Number(t.totalPossibleMarks ?? 0);
      const numericScore = Number(t.score ?? 0);
      const scorePercentage = computeAttemptPercentage(numericScore, totalPossibleMarks);
      return {
        title: t.title,
        score: t.score,
        totalPossibleMarks,
        scorePercentage,
      };
    })
    .filter(
      (t): t is typeof t & { scorePercentage: number } =>
        t.scorePercentage !== null && t.scorePercentage < 60
    )
    .sort((a, b) => a.scorePercentage - b.scorePercentage)
    .slice(0, 5);

  return weakTopics.map((t) => ({
    assessmentTitle: t.title,
    score: t.score,
    totalPossibleMarks: t.totalPossibleMarks,
    scorePercentage: t.scorePercentage,
    recommendation: `Review the material for "${t.title}" — your score (${t.scorePercentage}%) was below the passing threshold.`,
  }));
}
