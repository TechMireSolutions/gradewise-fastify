import { db } from "../../db/index.js";
import {
  assessmentAttempts,
  studentAnswers,
} from "../../db/schema.js";
import { eq } from "drizzle-orm";
import { NotFoundError, ForbiddenError } from "../../utils/errors.js";
import { hasRole } from "../../constants/roles.js";
import { computeAttemptPercentage } from "../../utils/scores.js";
import { loadAssessmentForViewing } from "../assessments/assessments-common.js";
import { getAttemptReport } from "../analytics/attempt-report.service.js";
import { loadMarkChanges, toTeacherMark } from "../analytics/mark-changes.js";
import { hasVisibleResult, RESULTS_HIDDEN_MESSAGE } from "../analytics/shared.js";
import { loadAttemptPassages } from "./attempt-passages.js";
import { loadAttemptQuestions, studentSafeOptions } from "./generation.js";

async function assertResultIsVisible(attemptId: number): Promise<void> {
  const [attempt] = await db
    .select({ isVisible: hasVisibleResult })
    .from(assessmentAttempts)
    .where(eq(assessmentAttempts.id, attemptId))
    .limit(1);
  if (attempt?.isVisible === false) throw new ForbiddenError(RESULTS_HIDDEN_MESSAGE);
}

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
  if (!isOwnAttempt) await loadAssessmentForViewing(attempt[0].assessmentId, userId, role);
  else if (attempt[0].status === "completed") await assertResultIsVisible(submissionId);

  const questions = await loadAttemptQuestions(submissionId);
  const passages = await loadAttemptPassages(submissionId, questions);

  const answers = await db
    .select()
    .from(studentAnswers)
    .where(eq(studentAnswers.attemptId, submissionId));

  const changes = attempt[0].status === "completed" ? await loadMarkChanges(submissionId) : null;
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
      wordLimit: q.wordLimit,
      passage: q.passage,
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
      teacherMark: toTeacherMark(changes?.get(q.id)),
    };
  });

  const numericScore = Number(attempt[0].score ?? 0);
  // Without a comparison: students never learn their rank or the class figures from here.
  const report =
    attempt[0].status === "completed"
      ? await getAttemptReport(
          attempt[0],
          questions.map(({ id, positiveMarks }) => {
            const { studentAnswer = null, isCorrect = null, score = null } = answerMap.get(id) ?? {};
            return { positiveMarks, studentAnswer, isCorrect, score };
          }),
          { withComparison: false }
        )
      : null;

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
    report,
    passages,
    results,
  };
}
