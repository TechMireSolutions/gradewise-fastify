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
      and(
        eq(assessmentAttempts.assessmentId, assessmentId),
        eq(assessmentAttempts.studentId, studentId),
        eq(assessmentAttempts.status, "completed")
      )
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
                   where gq.attempt_id = ${assessmentAttempts.id}),
                  0
                )) * 100
            )
          ),
          cast(${assessmentAttempts.score} as float)
        )
    end
  )`;
}

export function roundScore(score: number | string | null | undefined, decimals = 2): number {
  if (score === null || score === undefined || score === "") return 0;
  const num = typeof score === "string" ? parseFloat(score) : score;
  if (isNaN(num)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
}

export function timeRangeCutoff(timeRange?: string): Date | null {
  if (!timeRange) return null;
  switch (timeRange) {
    case "7d":
      return new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    case "30d":
      return new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    case "90d":
      return new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    default:
      return null;
  }
}
