import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  generatedQuestions,
  studentAnswers,
  users,
  enrollments,
} from "../../db/schema.js";
import { eq, and, sql, desc, inArray } from "drizzle-orm";
import { ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { getCompletedAttempt, getAttemptQuestionsWithAnswers, roundScore, completedAttemptPercentageAvgSql } from "../analytics/shared.js";

async function assertCanViewAssessment(
  assessmentId: number,
  userId: number,
  role: string
): Promise<void> {
  const [assessment] = await db
    .select({ id: assessments.id, instructorId: assessments.instructorId })
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);
  if (!assessment) throw new NotFoundError("Assessment");
  if (!["admin", "super_admin"].includes(role) && assessment.instructorId !== userId) {
    throw new ForbiddenError("Access denied to this assessment");
  }
}

export async function getInstructorOverview(instructorId: number) {
  const [assessmentCounts] = await db
    .select({
      total: sql<number>`count(*)`,
      executed: sql<number>`count(case when ${assessments.isExecuted} = true then 1 end)`,
    })
    .from(assessments)
    .where(eq(assessments.instructorId, instructorId));

  const [totalEnrolled] = await db
    .select({ count: sql<number>`count(distinct ${enrollments.studentId})` })
    .from(enrollments)
    .innerJoin(assessments, eq(enrollments.assessmentId, assessments.id))
    .where(eq(assessments.instructorId, instructorId));

  const [attemptMetrics] = await db
    .select({
      completed: sql<number>`count(*)`,
      avgScore: completedAttemptPercentageAvgSql(),
    })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
    .where(
      and(
        eq(assessments.instructorId, instructorId),
        eq(assessmentAttempts.status, "completed")
      )
    );

  return {
    totalAssessments: Number(assessmentCounts?.total ?? 0),
    executedAssessments: Number(assessmentCounts?.executed ?? 0),
    totalStudents: Number(totalEnrolled?.count ?? 0),
    completedAttempts: Number(attemptMetrics?.completed ?? 0),
    averageScore: roundScore(attemptMetrics?.avgScore),
  };
}

export async function getInstructorExecutedAssessments(instructorId: number) {
  return db
    .select({
      id: assessments.id,
      title: assessments.title,
      isExecuted: assessments.isExecuted,
      createdAt: assessments.createdAt,
      attemptCount: sql<number>`count(distinct ${assessmentAttempts.id})`,
      completedCount: sql<number>`count(distinct case when ${assessmentAttempts.status} = 'completed' then ${assessmentAttempts.id} end)`,
      avgScore: completedAttemptPercentageAvgSql(),
    })
    .from(assessments)
    .leftJoin(assessmentAttempts, eq(assessmentAttempts.assessmentId, assessments.id))
    .where(and(eq(assessments.instructorId, instructorId), eq(assessments.isExecuted, true)))
    .groupBy(assessments.id)
    .orderBy(sql`${assessments.createdAt} DESC`);
}

function formatDuration(startedAt: Date | null, completedAt: Date | null, status: string | null): string {
  if (startedAt && completedAt) {
    const secs = Math.max(0, Math.floor((completedAt.getTime() - startedAt.getTime()) / 1000));
    const hrs = Math.floor(secs / 3600);
    const mins = Math.floor((secs % 3600) / 60);
    const remSecs = secs % 60;
    if (hrs > 0) return `${hrs}h ${mins}m`;
    if (mins > 0) return `${mins}m ${remSecs}s`;
    return `${remSecs}s`;
  }
  if (status === "pending") return "In Progress";
  return "—";
}

export async function getAssessmentStudents(
  assessmentId: number,
  userId: number,
  role: string
) {
  await assertCanViewAssessment(assessmentId, userId, role);

  const enrolledStudents = await db
    .select({
      studentId: users.id,
      name: users.name,
      email: users.email,
    })
    .from(enrollments)
    .innerJoin(users, eq(enrollments.studentId, users.id))
    .where(eq(enrollments.assessmentId, assessmentId))
    .orderBy(users.name);

  if (enrolledStudents.length === 0) return [];

  const attempts = await db
    .select({
      id: assessmentAttempts.id,
      studentId: assessmentAttempts.studentId,
      status: assessmentAttempts.status,
      score: assessmentAttempts.score,
      startedAt: assessmentAttempts.startedAt,
      completedAt: assessmentAttempts.completedAt,
    })
    .from(assessmentAttempts)
    .where(eq(assessmentAttempts.assessmentId, assessmentId))
    .orderBy(desc(assessmentAttempts.completedAt), desc(assessmentAttempts.startedAt), desc(assessmentAttempts.id));

  const attemptByStudent = new Map<number, (typeof attempts)[number]>();
  for (const attempt of attempts) {
    const existing = attemptByStudent.get(attempt.studentId);
    // Prefer latest completed attempt; fall back to latest attempt if none completed.
    if (!existing || (existing.status !== "completed" && attempt.status === "completed")) {
      attemptByStudent.set(attempt.studentId, attempt);
    }
  }

  const attemptIds = [...attemptByStudent.values()].map((a) => a.id);
  const questionStatsMap = new Map<number, { totalQuestions: number; totalMarks: number }>();
  const answerStatsMap = new Map<number, { correctAnswers: number; pendingGrading: number }>();

  if (attemptIds.length > 0) {
    const qRows = await db
      .select({
        attemptId: generatedQuestions.attemptId,
        totalQuestions: sql<number>`count(*)::int`,
        totalMarks: sql<number>`coalesce(sum(${generatedQuestions.positiveMarks}), 0)::float`,
      })
      .from(generatedQuestions)
      .where(inArray(generatedQuestions.attemptId, attemptIds))
      .groupBy(generatedQuestions.attemptId);

    for (const row of qRows) {
      questionStatsMap.set(row.attemptId, {
        totalQuestions: Number(row.totalQuestions ?? 0),
        totalMarks: Number(row.totalMarks ?? 0),
      });
    }

    const aRows = await db
      .select({
        attemptId: studentAnswers.attemptId,
        correctAnswers: sql<number>`count(case when ${studentAnswers.isCorrect} = true then 1 end)::int`,
        pendingGrading: sql<number>`count(case when ${studentAnswers.isCorrect} is null then 1 end)::int`,
      })
      .from(studentAnswers)
      .where(inArray(studentAnswers.attemptId, attemptIds))
      .groupBy(studentAnswers.attemptId);

    for (const row of aRows) {
      answerStatsMap.set(row.attemptId, {
        correctAnswers: Number(row.correctAnswers ?? 0),
        pendingGrading: Number(row.pendingGrading ?? 0),
      });
    }
  }

  return enrolledStudents.map((student) => {
    const attempt = attemptByStudent.get(student.studentId);
    const qStats = attempt ? questionStatsMap.get(attempt.id) : undefined;
    const aStats = attempt ? answerStatsMap.get(attempt.id) : undefined;

    const totalQuestions = qStats?.totalQuestions ?? 0;
    const totalMarks = qStats?.totalMarks ?? 0;
    const correctAnswers = aStats?.correctAnswers ?? 0;
    const numericScore = attempt?.score != null ? Number(attempt.score) : null;

    let percentage: number | null = null;
    if (attempt?.status === "completed") {
      if (totalMarks > 0 && numericScore !== null && !Number.isNaN(numericScore)) {
        percentage = Math.max(0, Math.min(100, Math.round((numericScore / totalMarks) * 100)));
      } else if (totalQuestions > 0) {
        percentage = Math.round((correctAnswers / totalQuestions) * 100);
      } else {
        percentage = 0;
      }
    }

    return {
      studentId: student.studentId,
      name: student.name,
      email: student.email,
      status: attempt?.status ?? null,
      score: attempt?.score ?? null,
      startedAt: attempt?.startedAt ?? null,
      completedAt: attempt?.completedAt ?? null,
      attemptId: attempt?.id ?? null,
      totalQuestions,
      correctAnswers,
      pendingGrading: aStats?.pendingGrading ?? 0,
      percentage,
      timeUsed: formatDuration(
        attempt?.startedAt ?? null,
        attempt?.completedAt ?? null,
        attempt?.status ?? null
      ),
    };
  });
}

export async function getStudentAttemptQuestions(
  assessmentId: number,
  studentId: number,
  userId: number,
  role: string
) {
  await assertCanViewAssessment(assessmentId, userId, role);
  const attempt = await getCompletedAttempt(assessmentId, studentId);
  const questions = await getAttemptQuestionsWithAnswers(attempt.id);

  return {
    attemptId: attempt.id,
    score: attempt.score,
    completedAt: attempt.completedAt,
    questions,
  };
}
