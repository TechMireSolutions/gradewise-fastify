/** When an assessment can be taken, and what happens to exams still running when it closes. */
import { eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessments, institutes } from "../../db/schema.js";
import type { ExamWindow } from "../student-assessments/attempt-timing.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../../utils/errors.js";

/** For queries that also left-join `institutes`: an institute decides for its own assessments. */
export const examWindowColumns = {
  opensAt: assessments.opensAt,
  closesAt: assessments.closesAt,
  endsAtClose: sql<boolean>`coalesce(${institutes.endsAtClose}, ${assessments.endsAtClose})`,
};

/** What starting, resuming and handing in an exam depend on. */
export async function loadExamRules(assessmentId: number, reader: Pick<typeof db, "select"> = db) {
  const [rules] = await reader
    .select({
      instructorId: assessments.instructorId,
      instituteId: assessments.instituteId,
      maxAttempts: assessments.maxAttempts,
      isReady: assessments.isReady,
      ...examWindowColumns,
    })
    .from(assessments)
    .leftJoin(institutes, eq(institutes.id, assessments.instituteId))
    .where(eq(assessments.id, assessmentId))
    .limit(1);
  if (!rules) throw new NotFoundError("Assessment");
  return rules;
}

export const EXAM_CLOSED_MESSAGE = "This exam is closed, so it can no longer be started.";

export function assertExamIsOpen({ opensAt, closesAt }: Omit<ExamWindow, "endsAtClose">, now = new Date()): void {
  if (opensAt && now < opensAt) throw new ForbiddenError("This exam is not open yet.");
  if (closesAt && now >= closesAt) throw new ForbiddenError(EXAM_CLOSED_MESSAGE);
}

export function assertValidWindow({ opensAt, closesAt }: { opensAt?: Date | null; closesAt?: Date | null }): void {
  if (opensAt && closesAt && closesAt <= opensAt) {
    throw new ValidationError("The closing time must come after the opening time.");
  }
}
