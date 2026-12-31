import { db } from "../../db/index.js";
import { assessments, questionBlocks, type Assessment, type QuestionBlock } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import { isAdminRole } from "../../constants/roles.js";
import { AppError, NotFoundError, ForbiddenError } from "../../utils/errors.js";

export function assertCanManageAssessment(
  assessment: Assessment,
  userId: number,
  role: string
): void {
  if (isAdminRole(role)) return;
  if (assessment.instructorId !== userId) {
    throw new ForbiddenError("Access denied to this assessment");
  }
}

export async function loadAssessmentForManagement(
  assessmentId: number,
  userId: number,
  role: string
): Promise<Assessment> {
  const [assessment] = await db
    .select()
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);
  if (!assessment) throw new NotFoundError("Assessment");
  assertCanManageAssessment(assessment, userId, role);
  return assessment;
}

/** Blocks in the order the instructor arranged them: they are always inserted in that order. */
export function loadQuestionBlocks(
  assessmentId: number,
  executor: Pick<typeof db, "select"> = db
): Promise<QuestionBlock[]> {
  return executor
    .select()
    .from(questionBlocks)
    .where(eq(questionBlocks.assessmentId, assessmentId))
    .orderBy(questionBlocks.id);
}

/** For work that is impossible without blocks, such as previews and papers. */
export async function requireQuestionBlocks(assessmentId: number): Promise<QuestionBlock[]> {
  const blocks = await loadQuestionBlocks(assessmentId);
  if (blocks.length === 0) {
    throw new AppError("NO_BLOCKS", "No question blocks configured for this assessment", 400);
  }
  return blocks;
}
