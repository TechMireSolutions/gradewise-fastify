/** Lets a teacher replace the mark of one answer. */
import { db } from "../../db/index.js";
import { markChanges, studentAnswers } from "../../db/schema.js";
import { AppError } from "../../utils/errors.js";
import type { Requester } from "../institutes/institute-access.js";
import { correctGrade } from "../student-assessments/mark-correction.js";
import { recalculateAttemptScore } from "../student-assessments/student-regrade.service.js";
import type { ChangeMarkInput } from "./instructor-analytics.schema.js";
import { assertMayMark, lockAnswer } from "./marked-attempt.js";

export async function changeMarkService(
  attemptId: number,
  questionId: number,
  { reason, ...input }: ChangeMarkInput,
  requester: Requester
) {
  await assertMayMark(attemptId, requester);

  return db.transaction(async (trx) => {
    const { question, answer: before } = await lockAnswer(trx, attemptId, questionId);
    const { score, isCorrect, rubricBreakdown } = correctGrade(question, before?.rubricBreakdown ?? null, input);
    // Whoever gives a mark has read the answer, so nobody has to review it after that.
    const grade = { score: String(score), isCorrect, rubricBreakdown, reviewedAt: new Date(), reviewedBy: requester.id };
    // A question that was left out may have no row yet.
    const [answer] = await trx
      .insert(studentAnswers)
      .values({ attemptId, questionId, ...grade })
      .onConflictDoUpdate({ target: [studentAnswers.attemptId, studentAnswers.questionId], set: grade })
      .returning({ id: studentAnswers.id });
    if (!answer) throw new AppError("SAVE_FAILED", "The mark could not be saved", 500);
    await trx.insert(markChanges).values({
      answerId: answer.id,
      changedBy: requester.id,
      score: grade.score,
      reason: reason || null,
      previousScore: before?.score ?? null,
      previousIsCorrect: before?.isCorrect ?? null,
      previousBreakdown: before?.rubricBreakdown ?? null,
    });
    return { attemptId, questionId, score, attemptScore: await recalculateAttemptScore(trx, attemptId) };
  });
}
