import { db } from "../../db/index.js";
import { assessmentAttempts, generatedQuestions, studentAnswers } from "../../db/schema.js";
import { eq, and, desc, sql } from "drizzle-orm";
import { NotFoundError } from "../../utils/errors.js";

export async function getCompletedAttempt(
  assessmentId: number,
  studentId: number,
  condition = completedAttemptsOf(studentId)
) {
  const [attempt] = await db
    .select()
    .from(assessmentAttempts)
    .where(
      and(eq(assessmentAttempts.assessmentId, assessmentId), condition)
    )
    .orderBy(desc(assessmentAttempts.completedAt))
    .limit(1);

  if (!attempt) throw new NotFoundError("Completed attempt");
  return attempt;
}

export async function getAttemptQuestionsWithAnswers(attemptId: number) {
  return db
    .select({
      questionId: generatedQuestions.id,
      questionText: generatedQuestions.questionText,
      questionType: generatedQuestions.questionType,
      questionOrder: generatedQuestions.questionOrder,
      correctAnswer: generatedQuestions.correctAnswer,
      options: generatedQuestions.options,
      positiveMarks: generatedQuestions.positiveMarks,
      negativeMarks: generatedQuestions.negativeMarks,
      rubricPoints: generatedQuestions.rubricPoints,
      studentAnswer: studentAnswers.studentAnswer,
      isCorrect: studentAnswers.isCorrect,
      score: studentAnswers.score,
      rubricBreakdown: studentAnswers.rubricBreakdown,
    })
    .from(generatedQuestions)
    .leftJoin(
      studentAnswers,
      and(
        eq(studentAnswers.questionId, generatedQuestions.id),
        eq(studentAnswers.attemptId, attemptId)
      )
    )
    .where(eq(generatedQuestions.attemptId, attemptId))
    .orderBy(generatedQuestions.questionOrder);
}

/**
 * SQL aggregate computing average percentage score (0–100) across completed
 * attempts, weighting each attempt against its own sum of generated question
 * positive marks. Attempts with no marks to earn, such as those without
 * questions, are left out; the result is null when none count.
 *
 * The inner query names `assessment_attempts.id` in full: without a join Drizzle
 * writes only "id", which would mean the question's own id there.
 */
export function completedAttemptPercentageAvgSql() {
  const totalMarks = sql`(
    select sum(cast(gq.positive_marks as float))
    from generated_questions gq
    where gq.attempt_id = assessment_attempts.id)`;

  return sql<number | null>`avg(
    case
      when ${assessmentAttempts.status} = 'completed' and ${totalMarks} > 0 then
        least(100, greatest(0, cast(${assessmentAttempts.score} as float) / ${totalMarks} * 100))
    end
  )`;
}

/** Attempts that count in class figures: staff trying an exam must not change them. */
export const isStudentAttempt = eq(assessmentAttempts.isStaff, false);

/**
 * Attempts that count as taken. One that was closed before it had any questions, because the exam
 * could not be written, does not. The table is named in full for the reason given above.
 */
export const isUsedAttempt = sql`(assessment_attempts.status <> 'abandoned' or exists (
  select 1 from generated_questions gq where gq.attempt_id = assessment_attempts.id))`;

/**
 * False while the exam it belongs to keeps its results back. Staff who try an exam they manage see
 * theirs at once. Everything that shows students their
 * own results must check this. The table is named in full for the reason given above.
 */
export const hasVisibleResult = sql<boolean>`(assessment_attempts.is_staff or not exists (
  select 1 from assessments subject
  inner join exams exam on exam.id = subject.exam_id
  where subject.id = assessment_attempts.assessment_id
    and exam.release_mode = 'manual' and exam.released_at is null))`;

export const RESULTS_HIDDEN_MESSAGE = "The results of this exam have not been released yet.";

/** Completed attempts whose results the student may see. */
export const visibleAttemptsOf = (studentId: number) => and(completedAttemptsOf(studentId), hasVisibleResult);

/** Completed attempts of one student. */
export function completedAttemptsOf(studentId: number) {
  return and(
    eq(assessmentAttempts.studentId, studentId),
    eq(assessmentAttempts.status, "completed")
  );
}

const TIME_RANGE_DAYS: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };

export function timeRangeCutoff(timeRange?: string): Date | null {
  if (!timeRange) return null;
  const days = TIME_RANGE_DAYS[timeRange];
  return days ? new Date(Date.now() - days * 24 * 60 * 60 * 1000) : null;
}
