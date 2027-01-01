/** The marks that teachers changed by hand, for the pages and reports that show an attempt. */
import { desc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { markChanges, studentAnswers, users } from "../../db/schema.js";

export interface MarkChange {
  score: string;
  previousScore: string | null;
  reason: string | null;
  changedAt: Date;
  /** Null when that account no longer exists. */
  changedBy: string | null;
}

/** The changes of an attempt by question, newest first. For staff: students see only `toTeacherMark`. */
export async function loadMarkChanges(attemptId: number): Promise<Map<number, MarkChange[]>> {
  const rows = await db
    .select({
      questionId: studentAnswers.questionId,
      score: markChanges.score,
      previousScore: markChanges.previousScore,
      reason: markChanges.reason,
      changedAt: markChanges.changedAt,
      changedBy: users.name,
    })
    .from(markChanges)
    .innerJoin(studentAnswers, eq(studentAnswers.id, markChanges.answerId))
    .leftJoin(users, eq(users.id, markChanges.changedBy))
    .where(eq(studentAnswers.attemptId, attemptId))
    .orderBy(desc(markChanges.id));
  const byQuestion = new Map<number, MarkChange[]>();
  for (const { questionId, ...change } of rows) {
    byQuestion.set(questionId, [...(byQuestion.get(questionId) ?? []), change]);
  }
  return byQuestion;
}

/** What a student learns about a changed mark: that a teacher gave it, and why. Never the old mark or a name. */
export const toTeacherMark = (changes: MarkChange[] | undefined): { reason: string | null } | null =>
  changes?.[0] ? { reason: changes[0].reason } : null;
