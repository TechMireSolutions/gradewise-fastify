/** What changing and confirming a mark have in common: who may do it, and when. */
import { and, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessmentAttempts, assessments, generatedQuestions, studentAnswers } from "../../db/schema.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { findMarkRefusal } from "../assessments/assessments-common.js";
import type { Transaction } from "../auth/user-accounts.js";
import type { Requester } from "../institutes/institute-access.js";

type OwnedAttempt = Pick<typeof assessmentAttempts.$inferSelect, "studentId" | "isStaff">;

/** Nobody marks their own exam. Staff who only tried an exam may: it counts in no figure. */
export const isOwnResult = (attempt: OwnedAttempt, requester: Requester): boolean =>
  attempt.studentId === requester.id && !attempt.isStaff;

export async function assertMayMark(attemptId: number, requester: Requester): Promise<void> {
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
}

/** The question and its answer, if any, of an exam that was handed in. Keeps the attempt locked. */
export async function lockAnswer(trx: Transaction, attemptId: number, questionId: number) {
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
  const [answer] = await trx
    .select()
    .from(studentAnswers)
    .where(and(eq(studentAnswers.attemptId, attemptId), eq(studentAnswers.questionId, questionId)))
    .limit(1);
  return { question, answer };
}
