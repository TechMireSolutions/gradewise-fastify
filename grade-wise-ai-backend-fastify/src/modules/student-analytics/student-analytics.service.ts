import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  enrollments,
  generatedQuestions,
  studentAnswers,
} from "../../db/schema.js";
import { eq, and, sql, desc, gte, inArray, type SQL } from "drizzle-orm";
import { getCompletedAttempt, getAttemptQuestionsWithAnswers, timeRangeCutoff, roundScore, completedAttemptPercentageAvgSql } from "../analytics/shared.js";


export async function getStudentOverview(studentId: number) {
  const [enrolled] = await db
    .select({ count: sql<number>`count(distinct ${enrollments.assessmentId})` })
    .from(enrollments)
    .where(eq(enrollments.studentId, studentId));

  const [attemptStats] = await db
    .select({
      completed: sql<number>`count(*)`,
      avgScore: completedAttemptPercentageAvgSql(),
    })
    .from(assessmentAttempts)
    .where(
      and(
        eq(assessmentAttempts.studentId, studentId),
        eq(assessmentAttempts.status, "completed")
      )
    );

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
    .where(
      and(
        eq(assessmentAttempts.studentId, studentId),
        eq(assessmentAttempts.status, "completed")
      )
    )
    .orderBy(desc(assessmentAttempts.completedAt))
    .limit(5);

  return {
    totalEnrolled: Number(enrolled?.count ?? 0),
    completedAssessments: Number(attemptStats?.completed ?? 0),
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
    score: latestCompleted?.score ?? null,
    completedAt: latestCompleted?.completedAt ?? null,
    attemptId: latestCompleted?.id ?? pending?.id ?? null,
  };
}

export async function getStudentAssessments(studentId: number) {
  const enrolled = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      maxAttempts: assessments.maxAttempts,
      enrolledAt: enrollments.enrolledAt,
    })
    .from(enrollments)
    .innerJoin(assessments, eq(enrollments.assessmentId, assessments.id))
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

  return enrolled.map((row) => {
    const list = attemptsByAssessment.get(row.id) ?? [];
    const maxAttempts = row.maxAttempts ?? 1;
    const summary = summarizeAssessmentAttempts(list, maxAttempts, expiredAbandonedIds);

    return {
      id: row.id,
      title: row.title,
      enrolledAt: row.enrolledAt,
      maxAttempts,
      ...summary,
    };
  });
}

export async function getStudentPerformance(studentId: number, timeRange = "30d") {
  const cutoff = timeRangeCutoff(timeRange);
  const filters: SQL[] = [
    eq(assessmentAttempts.studentId, studentId),
    eq(assessmentAttempts.status, "completed"),
  ];
  if (cutoff) filters.push(gte(assessmentAttempts.completedAt, cutoff));

  return db
    .select({
      title: assessments.title,
      score: assessmentAttempts.score,
      completedAt: assessmentAttempts.completedAt,
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
    .where(and(...filters))
    .orderBy(assessmentAttempts.completedAt)
    .limit(50);
}

export async function getStudentAssessmentDetail(studentId: number, assessmentId: number) {
  const attempt = await getCompletedAttempt(assessmentId, studentId);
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
  const attempt = await getCompletedAttempt(assessmentId, studentId);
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
    .where(
      and(
        eq(assessmentAttempts.studentId, studentId),
        eq(assessmentAttempts.status, "completed")
      )
    )
    .orderBy(desc(assessmentAttempts.completedAt));

  const totalScore = attempts.reduce((sum, a) => sum + Number(a.score ?? 0), 0);
  const avgScore = attempts.length > 0 ? totalScore / attempts.length : 0;

  return {
    totalAttempts: attempts.length,
    averageScore: Math.round(avgScore * 100) / 100,
    attempts,
  };
}

export function computeAttemptPercentage(
  score: number,
  totalPossibleMarks: number
): number | null {
  if (!Number.isFinite(totalPossibleMarks) || totalPossibleMarks <= 0) {
    return null;
  }
  const numericScore = Number.isFinite(score) ? score : 0;
  return Number(((numericScore / totalPossibleMarks) * 100).toFixed(2));
}

export async function getStudentRecommendations(studentId: number) {
  const attempts = await db
    .select({
      attemptId: assessmentAttempts.id,
      title: assessments.title,
      score: assessmentAttempts.score,
      totalPossibleMarks: sql<number>`coalesce(sum(cast(${generatedQuestions.positiveMarks} as float)), 0)`,
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
    .innerJoin(generatedQuestions, eq(generatedQuestions.attemptId, assessmentAttempts.id))
    .where(
      and(
        eq(assessmentAttempts.studentId, studentId),
        eq(assessmentAttempts.status, "completed")
      )
    )
    .groupBy(assessmentAttempts.id, assessments.title, assessmentAttempts.score);

  const weakTopics = attempts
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
