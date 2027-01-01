import { db } from "../../db/index.js";
import { type AssessmentAttempt, assessmentAttempts, studentAnswers } from "../../db/schema.js";
import { and, eq } from "drizzle-orm";
import { AppError } from "../../utils/errors.js";
import { loadAttemptPassages } from "./attempt-passages.js";
import { loadAttemptQuestions, abandonAttempt } from "./generation.js";
import { gradeAnswers } from "./student-evaluation.service.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { resolveGradingKey } from "../config/assessment-ai-key.js";
import { loadExamRules } from "../assessments/exam-window.js";
import { hasVisibleResult } from "../analytics/shared.js";
import { isExamExpired } from "./student-attempts.service.js";

// ─── Submit Assessment ───────────────────────────────────────────────────────

function assertOpenAttempt(
  attempt: AssessmentAttempt | undefined
): asserts attempt is AssessmentAttempt {
  if (!attempt) throw new AppError("INVALID_ATTEMPT", "Assessment attempt not found", 404);
  if (attempt.status === "completed") {
    throw new AppError("ALREADY_SUBMITTED", "This attempt has already been submitted", 400);
  }
  if (attempt.status === "abandoned") {
    throw new AppError("ATTEMPT_NOT_ACTIVE", "This attempt is no longer active", 400);
  }
}

export async function submitAssessmentService(
  studentId: number,
  assessmentId: number,
  attemptId: number,
  answers: Array<{ questionId: number; answer: string }>,
  byok?: EphemeralProviderConfig
) {
  const attemptWhere = and(
    eq(assessmentAttempts.id, attemptId),
    eq(assessmentAttempts.studentId, studentId),
    eq(assessmentAttempts.assessmentId, assessmentId)
  );

  // Pre-flight validation before any AI grading call.
  const [attempt] = await db
    .select()
    .from(assessmentAttempts)
    .where(attemptWhere)
    .limit(1);

  assertOpenAttempt(attempt);

  const questions = await loadAttemptQuestions(attemptId);

  if (questions.length === 0) {
    throw new AppError("NO_QUESTIONS", "No questions found for this attempt", 400);
  }

  const rules = await loadExamRules(assessmentId);
  if (await isExamExpired(attempt, questions, rules)) {
    await abandonAttempt(attemptId);
    throw new AppError(
      "ATTEMPT_EXPIRED",
      "Submission rejected because the exam time limit has expired.",
      400
    );
  }

  // De-duplicate answers by question so a malformed payload cannot violate
  // the (attempt_id, question_id) unique constraint.
  const incomingAnswers = Array.isArray(answers) ? answers : [];
  const dedupedAnswers = new Map<number, string>();
  for (const entry of incomingAnswers) {
    if (!Number.isInteger(entry.questionId)) continue;
    dedupedAnswers.set(entry.questionId, entry.answer);
  }

  // Strict two-pass grading runs outside the transaction so the attempt row
  // is not locked while the AI provider is being called. Objective questions
  // are graded locally; only ungraded open-ended answers are sent in one
  // batched LLM call. Answers the AI could not grade are stored as ungraded
  // (isCorrect = null, no marks) and picked up by the regrade sweep.
  const gradingKey = await resolveGradingKey(rules, studentId, byok);
  const grades = await gradeAnswers(questions, dedupedAnswers, gradingKey, await loadAttemptPassages(attemptId, questions));

  return db.transaction(async (trx) => {
    // Row lock makes submission idempotent under concurrent requests.
    const [lockedAttempt] = await trx
      .select()
      .from(assessmentAttempts)
      .where(attemptWhere)
      .limit(1)
      .for("update");

    assertOpenAttempt(lockedAttempt);

    const questionMap = new Map(questions.map((q) => [q.id, q]));
    let totalScore = 0;
    let correctCount = 0;
    let pendingGradingCount = 0;
    const answerRows: Array<typeof studentAnswers.$inferInsert> = [];

    for (const [questionId, answer] of dedupedAnswers) {
      const question = questionMap.get(questionId);
      if (!question) continue;

      const grade = grades.get(questionId);
      if (!grade) continue;
      const { score, isCorrect, rubricBreakdown, needsReview = false } = grade;
      const isUngraded = isCorrect === null;
      if (isUngraded) pendingGradingCount++;
      if (isCorrect) correctCount++;
      totalScore += score;

      answerRows.push({
        attemptId,
        questionId,
        studentAnswer: answer,
        isCorrect,
        score: isUngraded ? null : String(score),
        rubricBreakdown,
        needsReview,
      });
    }

    if (answerRows.length > 0) {
      await trx.insert(studentAnswers).values(answerRows);
    }

    const finalScore = Math.max(0, totalScore);

    const [graded] = await trx
      .update(assessmentAttempts)
      .set({
        status: "completed",
        completedAt: new Date(),
        score: String(finalScore),
      })
      .where(eq(assessmentAttempts.id, attemptId))
      .returning({ isVisible: hasVisibleResult });

    if (graded?.isVisible === false) return { attemptId, status: "completed", isResultHidden: true };
    return {
      attemptId,
      score: finalScore,
      totalQuestions: questions.length,
      correctAnswers: correctCount,
      pendingGradingCount,
      status: "completed",
    };
  });
}
