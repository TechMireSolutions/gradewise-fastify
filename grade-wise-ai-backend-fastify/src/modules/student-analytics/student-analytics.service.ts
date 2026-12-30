import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  enrollments,
  generatedQuestions,
  studentAnswers,
} from "../../db/schema.js";
import { eq, and, sql, desc, gte, type SQL } from "drizzle-orm";
import { getCompletedAttempt, getAttemptQuestionsWithAnswers, timeRangeCutoff, roundScore } from "../analytics/shared.js";


export async function getStudentOverview(studentId: number) {
  const [enrolled] = await db
    .select({ count: sql<number>`count(distinct ${enrollments.assessmentId})` })
    .from(enrollments)
    .where(eq(enrollments.studentId, studentId));

  const [attemptStats] = await db
    .select({
      completed: sql<number>`count(*)`,
      avgScore: sql<number>`avg(cast(${assessmentAttempts.score} as float))`,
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

  const attemptsByAssessment = new Map<number, typeof attempts>();
  for (const attempt of attempts) {
    const list = attemptsByAssessment.get(attempt.assessmentId) ?? [];
    list.push(attempt);
    attemptsByAssessment.set(attempt.assessmentId, list);
  }

  return enrolled.map((row) => {
    const list = attemptsByAssessment.get(row.id) ?? [];
    const maxAttempts = row.maxAttempts ?? 1;
    const completedList = list.filter((a) => a.status === "completed");
    const attemptsUsed = completedList.length;
    const pending = list.find((a) => a.status === "pending");
    const latestCompleted = completedList[0];
    const hasPendingAttempt = Boolean(pending);
    const isLocked = !hasPendingAttempt && attemptsUsed >= maxAttempts;

    return {
      id: row.id,
      title: row.title,
      enrolledAt: row.enrolledAt,
      maxAttempts,
      attemptsUsed,
      hasPendingAttempt,
      isLocked,
      status: hasPendingAttempt ? "pending" : (latestCompleted?.status ?? null),
      score: latestCompleted?.score ?? null,
      completedAt: latestCompleted?.completedAt ?? null,
      attemptId: latestCompleted?.id ?? pending?.id ?? null,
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
  const [assessment] = await db
    .select()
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

export async function getStudentRecommendations(studentId: number) {
  const weakTopics = await db
    .select({
      title: assessments.title,
      score: assessmentAttempts.score,
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
    .where(
      and(
        eq(assessmentAttempts.studentId, studentId),
        eq(assessmentAttempts.status, "completed"),
        sql`cast(${assessmentAttempts.score} as float) < 60`
      )
    )
    .orderBy(assessmentAttempts.score)
    .limit(5);

  return weakTopics.map((t) => ({
    assessmentTitle: t.title,
    score: t.score,
    recommendation: `Review the material for "${t.title}" — your score was below passing threshold.`,
  }));
}
