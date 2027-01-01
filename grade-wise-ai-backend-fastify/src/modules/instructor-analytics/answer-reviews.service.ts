/** The long answers that wait for a teacher, and confirming a mark of the AI. */
import { and, asc, eq, sql, type SQL } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessmentAttempts, assessments, generatedPassages, generatedQuestions, studentAnswers, users } from "../../db/schema.js";
import { ConflictError } from "../../utils/errors.js";
import { isToReview } from "../analytics/long-answer-review.js";
import { findMarkRefusal, loadAssessmentForViewing } from "../assessments/assessments-common.js";
import type { Requester } from "../institutes/institute-access.js";
import { getCriteriaToMark } from "../student-assessments/mark-correction.js";
import { assertMayMark, isOwnResult, lockAnswer } from "./marked-attempt.js";

/** Long answers fill a screen each. The next ones follow as these are done. */
const SHOWN_AT_ONCE = 10;

/** The ones handed in first come first. `total` counts those that are not in the list too. */
export async function getAnswersToReview(assessmentId: number, requester: Requester) {
  const assessment = await loadAssessmentForViewing(assessmentId, requester.id, requester.role);
  const [rows, refusal] = await Promise.all([
    db
      .select({
        attemptId: assessmentAttempts.id,
        studentId: assessmentAttempts.studentId,
        isStaff: assessmentAttempts.isStaff,
        studentName: users.name,
        completedAt: assessmentAttempts.completedAt,
        language: assessmentAttempts.language,
        question: generatedQuestions,
        passage: generatedPassages,
        studentAnswer: studentAnswers.studentAnswer,
        isCorrect: studentAnswers.isCorrect,
        score: studentAnswers.score,
        rubricBreakdown: studentAnswers.rubricBreakdown,
        isUnsure: studentAnswers.needsReview,
        total: sql<number>`count(*) over ()::int`,
      })
      .from(studentAnswers)
      .innerJoin(generatedQuestions, eq(generatedQuestions.id, studentAnswers.questionId))
      .leftJoin(
        generatedPassages,
        and(eq(generatedPassages.attemptId, generatedQuestions.attemptId), eq(generatedPassages.position, generatedQuestions.passage))
      )
      .innerJoin(assessmentAttempts, eq(assessmentAttempts.id, studentAnswers.attemptId))
      .innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId))
      .innerJoin(users, eq(users.id, assessmentAttempts.studentId))
      .where(and(eq(assessments.id, assessmentId), isToReview))
      .orderBy(asc(assessmentAttempts.completedAt), asc(assessmentAttempts.id), asc(generatedQuestions.questionOrder))
      .limit(SHOWN_AT_ONCE),
    findMarkRefusal(assessment, requester),
  ]);

  return {
    total: rows[0]?.total ?? 0,
    /** Whether students wait for these reviews before they see their results. */
    isHolding: assessment.longAnswerRelease === "after_review",
    /** Why this person may only read the list, or null. */
    refusal,
    answers: rows.map(({ question, passage, total: _total, studentId, isStaff, ...row }) => ({
      ...row,
      studentId,
      isOwn: isOwnResult({ studentId, isStaff }, requester),
      questionId: question.id,
      questionOrder: question.questionOrder,
      questionType: question.questionType,
      questionText: question.questionText,
      passage: passage && { title: passage.title, text: passage.text },
      correctAnswer: question.correctAnswer,
      rubricPoints: question.rubricPoints,
      positiveMarks: question.positiveMarks,
      wordLimit: question.wordLimit,
      criteriaToMark: getCriteriaToMark(question),
    })),
  };
}

/** How many answers wait, by assessment. */
export async function countAnswersToReview(condition: SQL | undefined): Promise<Map<number, number>> {
  const rows = await db
    .select({ assessmentId: assessments.id, count: sql<number>`count(*)::int` })
    .from(studentAnswers)
    .innerJoin(generatedQuestions, eq(generatedQuestions.id, studentAnswers.questionId))
    .innerJoin(assessmentAttempts, eq(assessmentAttempts.id, studentAnswers.attemptId))
    .innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId))
    .where(and(condition, isToReview))
    .groupBy(assessments.id);
  return new Map(rows.map(({ assessmentId, count }) => [assessmentId, count]));
}

/** Keeps the AI's mark. Changing a mark counts as a review as well. */
export async function confirmMarkService(attemptId: number, questionId: number, requester: Requester) {
  await assertMayMark(attemptId, requester);
  return db.transaction(async (trx) => {
    const { answer } = await lockAnswer(trx, attemptId, questionId);
    if (!answer || answer.isCorrect === null) throw new ConflictError("This answer has no mark yet. Give it one yourself.");
    // The mark on their screen may be older than the one a colleague has given since.
    if (answer.reviewedAt) throw new ConflictError("Someone has reviewed this answer already.");
    await trx
      .update(studentAnswers)
      .set({ reviewedAt: new Date(), reviewedBy: requester.id })
      .where(eq(studentAnswers.id, answer.id));
    return { attemptId, questionId };
  });
}
