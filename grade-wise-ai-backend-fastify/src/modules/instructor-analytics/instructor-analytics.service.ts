import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  generatedQuestions,
  studentAnswers,
  users,
  enrollments,
} from "../../db/schema.js";
import { eq, and, sql, desc, inArray, isNotNull, isNull, ne, or } from "drizzle-orm";
import { assessmentsInScope, findMarkRefusal, loadAssessmentForViewing } from "../assessments/assessments-common.js";
import { getAttemptReport } from "../analytics/attempt-report.service.js";
import { loadMarkChanges, toTeacherMark } from "../analytics/mark-changes.js";
import { loadAttemptPassages } from "../student-assessments/attempt-passages.js";
import { isToReview } from "../analytics/long-answer-review.js";
import { averageOf, latestResults } from "../analytics/results.js";
import {
  getAttemptQuestionsWithAnswers,
  getCompletedAttempt,
  isStudentAttempt,
} from "../analytics/shared.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import type { AssessmentScopeQuery } from "../../schemas/common.js";
import { hasStudiedAt, isInstituteStudent, type Requester } from "../institutes/institute-access.js";
import { getCriteriaToMark } from "../student-assessments/mark-correction.js";
import { countAnswersToReview } from "./answer-reviews.service.js";
import { isOwnResult } from "./marked-attempt.js";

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
    .innerJoin(users, eq(enrollments.studentId, users.id))
    .where(
      and(
        eq(assessments.instructorId, instructorId),
        // In an institute, what someone is there counts: a teacher elsewhere may be its student.
        or(and(isNull(assessments.instituteId), eq(users.role, "student")), hasStudiedAt(assessments.instituteId))
      )
    );

  const [attemptMetrics] = await db
    .select({ completed: sql<number>`count(*)` })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessmentAttempts.assessmentId, assessments.id))
    .where(
      and(
        eq(assessments.instructorId, instructorId),
        eq(assessmentAttempts.status, "completed"),
        isStudentAttempt
      )
    );

  return {
    totalAssessments: Number(assessmentCounts?.total ?? 0),
    executedAssessments: Number(assessmentCounts?.executed ?? 0),
    totalStudents: Number(totalEnrolled?.count ?? 0),
    completedAttempts: Number(attemptMetrics?.completed ?? 0),
  };
}

export async function getExecutedAssessments(query: AssessmentScopeQuery, requester: Requester) {
  const inScope = await assessmentsInScope(query, requester);
  const rows = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      isExecuted: assessments.isExecuted,
      createdAt: assessments.createdAt,
      instructorName: users.name,
      attemptCount: sql<number>`count(distinct ${assessmentAttempts.id})`,
      completedCount: sql<number>`count(distinct case when ${assessmentAttempts.status} = 'completed' then ${assessmentAttempts.id} end)`,
    })
    .from(assessments)
    .innerJoin(users, eq(users.id, assessments.instructorId))
    .leftJoin(assessmentAttempts, and(eq(assessmentAttempts.assessmentId, assessments.id), isStudentAttempt))
    .where(and(inScope, eq(assessments.isExecuted, true)))
    .groupBy(assessments.id, users.name)
    .orderBy(sql`${assessments.createdAt} DESC`);

  const results = latestResults(and(inScope, isStudentAttempt));
  const averages = await db
    .select({ assessmentId: results.assessmentId, average: averageOf(results) })
    .from(results)
    .groupBy(results.assessmentId);
  const reviews = await countAnswersToReview(inScope);
  const averageById = new Map(averages.map(({ assessmentId, average }) => [assessmentId, average]));

  return rows.map((row) => ({
    ...row,
    attemptCount: Number(row.attemptCount),
    completedCount: Number(row.completedCount),
    avgScore: averageById.get(row.id) ?? null,
    /** Long answers that wait for a teacher. */
    toReview: reviews.get(row.id) ?? 0,
  }));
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

/**
 * Everyone enrolled, plus students who were removed after finishing: their results are kept.
 * The owner is always enrolled, so they are listed only once they have finished the exam.
 */
export async function getAssessmentStudents(
  assessmentId: number,
  userId: number,
  role: string
) {
  const { instructorId, instituteId } = await loadAssessmentForViewing(assessmentId, userId, role);

  const students = await db
    .select({
      studentId: users.id,
      name: users.name,
      email: users.email,
      signInName: signInNameColumn,
      // In an institute, what someone is there counts: a teacher elsewhere may be its student.
      isStudent: instituteId
        ? sql<boolean>`${isInstituteStudent(instituteId)}`
        : sql<boolean>`${users.role} = 'student'`,
      enrollmentId: enrollments.id,
    })
    .from(users)
    .leftJoin(
      enrollments,
      and(eq(enrollments.studentId, users.id), eq(enrollments.assessmentId, assessmentId))
    )
    .where(
      or(
        and(isNotNull(enrollments.id), ne(users.id, instructorId)),
        inArray(
          users.id,
          db
            .select({ studentId: assessmentAttempts.studentId })
            .from(assessmentAttempts)
            .where(
              and(
                eq(assessmentAttempts.assessmentId, assessmentId),
                eq(assessmentAttempts.status, "completed")
              )
            )
        )
      )
    )
    .orderBy(users.name);

  if (students.length === 0) return [];

  const attempts = await db
    .select({
      id: assessmentAttempts.id,
      studentId: assessmentAttempts.studentId,
      status: assessmentAttempts.status,
      score: assessmentAttempts.score,
      startedAt: assessmentAttempts.startedAt,
      completedAt: assessmentAttempts.completedAt,
      isStaff: assessmentAttempts.isStaff,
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
  const answerStatsMap = new Map<number, { correctAnswers: number; pendingGrading: number; toReview: number }>();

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
        toReview: sql<number>`(count(*) filter (where ${isToReview}))::int`,
      })
      .from(studentAnswers)
      .innerJoin(generatedQuestions, eq(generatedQuestions.id, studentAnswers.questionId))
      .innerJoin(assessmentAttempts, eq(assessmentAttempts.id, studentAnswers.attemptId))
      .innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId))
      .where(inArray(studentAnswers.attemptId, attemptIds))
      .groupBy(studentAnswers.attemptId);

    for (const row of aRows) {
      answerStatsMap.set(row.attemptId, {
        correctAnswers: Number(row.correctAnswers ?? 0),
        pendingGrading: Number(row.pendingGrading ?? 0),
        toReview: Number(row.toReview ?? 0),
      });
    }
  }

  return students.map((student) => {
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
      signInName: student.signInName,
      isEnrolled: student.enrollmentId !== null,
      /** Listed, but left out of the class figures. */
      isStaff: attempt?.isStaff ?? !student.isStudent,
      status: attempt?.status ?? null,
      score: attempt?.score ?? null,
      startedAt: attempt?.startedAt ?? null,
      completedAt: attempt?.completedAt ?? null,
      attemptId: attempt?.id ?? null,
      totalQuestions,
      totalMarks,
      correctAnswers,
      pendingGrading: aStats?.pendingGrading ?? 0,
      /** Long answers of this attempt that wait for a teacher. */
      toReview: aStats?.toReview ?? 0,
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
  const requester = { id: userId, role };
  const assessment = await loadAssessmentForViewing(assessmentId, userId, role);
  const attempt = await getCompletedAttempt(assessmentId, studentId);
  const [questions, changes, refusal] = await Promise.all([
    getAttemptQuestionsWithAnswers(attempt.id),
    loadMarkChanges(attempt.id),
    findMarkRefusal(assessment, requester),
  ]);

  return {
    attemptId: attempt.id,
    score: attempt.score,
    completedAt: attempt.completedAt,
    language: attempt.language,
    report: await getAttemptReport(attempt, questions, { withComparison: true }),
    canChangeMarks: refusal === null && !isOwnResult(attempt, requester),
    passages: await loadAttemptPassages(attempt.id, questions),
    questions: questions.map(({ marking, ...question }) => ({
      ...question,
      criteriaToMark: getCriteriaToMark({ ...question, marking }),
      teacherMark: toTeacherMark(changes.get(question.questionId)),
      markChanges: changes.get(question.questionId) ?? [],
    })),
  };
}
