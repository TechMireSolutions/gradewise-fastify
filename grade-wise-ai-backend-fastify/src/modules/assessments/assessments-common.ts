import { db } from "../../db/index.js";
import { assessments, questionBlocks, type Assessment, type QuestionBlock } from "../../db/schema.js";
import { eq, type SQL } from "drizzle-orm";
import { isAdminRole } from "../../constants/roles.js";
import type { AssessmentScope } from "../../schemas/common.js";
import { AppError, NotFoundError, ForbiddenError } from "../../utils/errors.js";

export const canManageAssessment = (assessment: Assessment, userId: number, role: string): boolean =>
  isAdminRole(role) || assessment.instructorId === userId;

/** The condition for a list: the requester's own assessments, or everyone's (`all`, for admins only). */
export function assessmentsInScope(
  scope: AssessmentScope,
  requester: { id: number; role: string }
): SQL | undefined {
  if (scope === "mine") return eq(assessments.instructorId, requester.id);
  if (!isAdminRole(requester.role)) {
    throw new ForbiddenError("Only admins can see every instructor's assessments");
  }
  return undefined;
}

export function assertCanManageAssessment(
  assessment: Assessment,
  userId: number,
  role: string
): void {
  if (!canManageAssessment(assessment, userId, role)) {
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

/** Blocks in the order the instructor arranged them. */
export function loadQuestionBlocks(
  assessmentId: number,
  executor: Pick<typeof db, "select"> = db
): Promise<QuestionBlock[]> {
  return executor
    .select()
    .from(questionBlocks)
    .where(eq(questionBlocks.assessmentId, assessmentId))
    .orderBy(questionBlocks.position, questionBlocks.id);
}

/** For work that is impossible without blocks, such as previews and papers. */
export async function requireQuestionBlocks(assessmentId: number): Promise<QuestionBlock[]> {
  const blocks = await loadQuestionBlocks(assessmentId);
  if (blocks.length === 0) {
    throw new AppError("NO_BLOCKS", "No question blocks configured for this assessment", 400);
  }
  return blocks;
}
