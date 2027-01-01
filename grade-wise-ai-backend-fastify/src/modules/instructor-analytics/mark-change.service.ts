/** Lets a teacher replace the mark of one answer. */
import { and, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessmentAttempts, assessments, generatedQuestions, markChanges, studentAnswers } from "../../db/schema.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { findMarkRefusal } from "../assessments/assessments-common.js";
import type { Requester } from "../institutes/institute-access.js";
import { correctGrade } from "../student-assessments/mark-correction.js";
import { recalculateAttemptScore } from "../student-assessments/student-regrade.service.js";
import type { ChangeMarkInput } from "./instructor-analytics.schema.js";

type OwnedAttempt = Pick<typeof assessmentAttempts.$inferSelect, "studentId" | "isStaff">;

/** Nobody marks their own exam. Staff who only tried an exam may: it counts in no figure. */
export const isOwnResult = (attempt: OwnedAttempt, requester: Requester): boolean =>
  attempt.studentId === requester.id && !attempt.isStaff;

export async function changeMarkService(
  attemptId: number,
  questionId: number,
  { reason, ...input }: ChangeMarkInput,
  requester: Requester
) {
  const [found] = await db
    .select({ attempt: assessmentAttempts, assessment: assessments })
    .from(assessmentAttempts)
    .innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId))
    .where(eq(assessmentAttempts.id, attemptId))
    .limit(1);
  if (!found) throw new NotFoundError("Attempt");
  const refusal = await findMarkRefusal(found.assessment, requester);
  if (refusal) throw new ForbiddenError(refusal);
  if (isOwnResult(found.attempt, requester)) throw new ForbiddenError("You cannot change the marks of your own exam.");

  return db.transaction(async (trx) => {
    // The regrade sweep takes the same lock, so neither can write a total that misses the other's mark.
    const [attempt] = await trx
      .select({ status: assessmentAttempts.status })
      .from(assessmentAttempts)
      .where(eq(assessmentAttempts.id, attemptId))
      .for("update");
    if (attempt?.status !== "completed") throw new ConflictError("Marks can be changed once the exam is handed in.");

    const [question] = await trx
      .select()
      .from(generatedQuestions)
      .where(and(eq(generatedQuestions.id, questionId), eq(generatedQuestions.attemptId, attemptId)))
      .limit(1);
    if (!question) throw new NotFoundError("Question");
    const [before] = await trx
      .select()
      .from(studentAnswers)
      .where(and(eq(studentAnswers.attemptId, attemptId), eq(studentAnswers.questionId, questionId)))
      .limit(1);

    const { score, isCorrect, rubricBreakdown } = correctGrade(question, before?.rubricBreakdown ?? null, input);
    const grade = { score: String(score), isCorrect, rubricBreakdown };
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
