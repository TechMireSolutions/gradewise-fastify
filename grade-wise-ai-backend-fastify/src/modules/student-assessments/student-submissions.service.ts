import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  studentAnswers,
} from "../../db/schema.js";
import { eq } from "drizzle-orm";
import { NotFoundError, ForbiddenError } from "../../utils/errors.js";
import { hasRole, isAdminRole } from "../../constants/roles.js";
import { computeAttemptPercentage } from "../../utils/scores.js";
import { loadAttemptQuestions, studentSafeOptions } from "./generation.js";

// ─── Get Submission Details ──────────────────────────────────────────────────

export async function getSubmissionDetailsService(
  userId: number,
  submissionId: number,
  role: string
) {
  const attempt = await db
    .select()
    .from(assessmentAttempts)
    .where(eq(assessmentAttempts.id, submissionId))
    .limit(1);

  if (!attempt[0]) throw new NotFoundError("Submission");

  // Whoever takes an exam is its student, whatever their role: an admin must not
  // see the answers of their own open attempt either.
  const isOwnAttempt = attempt[0].studentId === userId;
  if (!isOwnAttempt && !hasRole(role, "instructor")) {
    throw new ForbiddenError("Access denied to this submission");
  }
  if (!isOwnAttempt && !isAdminRole(role)) {
    const [assessment] = await db
      .select({ instructorId: assessments.instructorId })
      .from(assessments)
      .where(eq(assessments.id, attempt[0].assessmentId))
      .limit(1);
    if (!assessment || assessment.instructorId !== userId) {
      throw new ForbiddenError("Access denied to this submission");
    }
  }

  const questions = await loadAttemptQuestions(submissionId);

  const answers = await db
    .select()
    .from(studentAnswers)
    .where(eq(studentAnswers.attemptId, submissionId));

  const answerMap = new Map(answers.map((a) => [a.questionId, a]));

  let correctAnswersCount = 0;
  let totalPossibleMarks = 0;
  let pendingGradingCount = 0;
  const canRevealAnswerMaterial =
    !isOwnAttempt || attempt[0].status === "completed";

  const results = questions.map((q) => {
    const answer = answerMap.get(q.id);
    // A stored answer without a verdict is still awaiting AI grading.
    const isCorrect = answer ? answer.isCorrect : false;
    if (isCorrect === null) pendingGradingCount++;
    if (isCorrect) correctAnswersCount++;

    totalPossibleMarks += Number(q.positiveMarks ?? 1);

    const baseResult = {
      questionId: q.id,
      questionText: q.questionText,
      questionType: q.questionType,
      options: canRevealAnswerMaterial ? q.options : studentSafeOptions(q),
      maxScore: Number(q.positiveMarks ?? 1),
      studentAnswer: answer?.studentAnswer ?? null,
      isCorrect,
      score: answer?.score ?? "0",
    };

    if (!canRevealAnswerMaterial) return baseResult;

    return {
      ...baseResult,
      correctAnswer: q.correctAnswer,
      rubricPoints: q.rubricPoints ?? [],
      rubricBreakdown: answer?.rubricBreakdown ?? null,
    };
  });

  const numericScore = Number(attempt[0].score ?? 0);

  return {
    attemptId: attempt[0].id,
    score: attempt[0].score,
    scorePercentage: computeAttemptPercentage(numericScore, totalPossibleMarks) ?? 0,
    totalQuestionsCount: questions.length,
    correctAnswersCount,
    pendingGradingCount,
    totalPossibleMarks,
    status: attempt[0].status,
    startedAt: attempt[0].startedAt,
    completedAt: attempt[0].completedAt,
    language: attempt[0].language,
    results,
  };
}
