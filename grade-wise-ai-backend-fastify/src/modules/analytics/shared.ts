import { db } from "../../db/index.js";
import { assessmentAttempts, generatedQuestions, studentAnswers } from "../../db/schema.js";
import { eq, and, desc, sql } from "drizzle-orm";
import { NotFoundError } from "../../utils/errors.js";
import { isAwaitingReview } from "./long-answer-review.js";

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
      marking: generatedQuestions.marking,
      wordLimit: generatedQuestions.wordLimit,
      passage: generatedQuestions.passage,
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

/** Attempts that count in class figures: staff trying an exam must not change them. */
export const isStudentAttempt = eq(assessmentAttempts.isStaff, false);

/**
 * Attempts that count as taken. One that was closed before it had any questions, because the exam
 * could not be written, does not. The table is named in full because without a join Drizzle writes
 * only "id", which would mean the question's own id there.
 */
export const isUsedAttempt = sql`(assessment_attempts.status <> 'abandoned' or exists (
  select 1 from generated_questions gq where gq.attempt_id = assessment_attempts.id))`;

/**
 * False while the exam it belongs to keeps its results back, or a teacher has to review a long answer
 * first. Staff who try an exam they manage see theirs at once. Everything that shows students their own results must check this. The table is named
 * in full for the reason given above.
 */
export const hasVisibleResult = sql<boolean>`(assessment_attempts.is_staff or not (exists (
  select 1 from assessments subject
  inner join exams exam on exam.id = subject.exam_id
  where subject.id = assessment_attempts.assessment_id
    and exam.release_mode = 'manual' and exam.released_at is null) or ${isAwaitingReview}))`;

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
