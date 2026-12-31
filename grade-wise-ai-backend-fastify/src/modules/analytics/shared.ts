import { db } from "../../db/index.js";
import { assessmentAttempts, generatedQuestions, studentAnswers } from "../../db/schema.js";
import { eq, and, desc, sql } from "drizzle-orm";
import { NotFoundError } from "../../utils/errors.js";

export async function getCompletedAttempt(
  assessmentId: number,
  studentId: number
) {
  const [attempt] = await db
    .select()
    .from(assessmentAttempts)
    .where(
      and(eq(assessmentAttempts.assessmentId, assessmentId), completedAttemptsOf(studentId))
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
 * positive marks. Falls back to raw score if no questions exist.
 *
 * The inner query names `assessment_attempts.id` in full: without a join Drizzle
 * writes only "id", which would mean the question's own id there.
 */
export function completedAttemptPercentageAvgSql() {
  return sql<number>`avg(
    case
      when ${assessmentAttempts.status} = 'completed' then
        coalesce(
          least(
            100,
            greatest(
              0,
              (cast(${assessmentAttempts.score} as float) /
                nullif(
                  (select sum(cast(gq.positive_marks as float))
                   from generated_questions gq
                   where gq.attempt_id = assessment_attempts.id),
                  0
                )) * 100
            )
          ),
          cast(${assessmentAttempts.score} as float)
        )
    end
  )`;
}


/** Attempts that count in class figures: staff trying an exam must not change them. */
export const isStudentAttempt = eq(assessmentAttempts.isStaff, false);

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
