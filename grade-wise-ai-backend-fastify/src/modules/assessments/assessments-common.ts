import { db } from "../../db/index.js";
import { assessments, questionBlocks, type Assessment, type QuestionBlock } from "../../db/schema.js";
import { and, eq, type SQL } from "drizzle-orm";
import { isAdminRole } from "../../constants/roles.js";
import type { AssessmentScopeQuery } from "../../schemas/common.js";
import { AppError, NotFoundError, ForbiddenError } from "../../utils/errors.js";
import {
  findInstituteAccess,
  isManager,
  isStaffRole,
  requireInstituteStaff,
  type InstituteAccess,
  type Reader,
  type Requester,
} from "../institutes/institute-access.js";

/** `view` shows everything, the results included, and changes nothing. */
export type AssessmentAccess = "manage" | "view" | "none";

type OwnedAssessment = Pick<Assessment, "instructorId" | "instituteId">;

/**
 * Who may do what with an assessment. `access` is the requester's place in the institute that
 * owns it, or null for private work and for people outside that institute.
 */
export function decideAssessmentAccess(
  assessment: OwnedAssessment,
  requester: Requester,
  access: Pick<InstituteAccess, "role" | "institute"> | null
): AssessmentAccess {
  if (isAdminRole(requester.role)) return "manage";
  const isInstructor = assessment.instructorId === requester.id;
  if (!assessment.instituteId) return isInstructor ? "manage" : "none";
  // Someone who left keeps nothing here, not even what they wrote.
  if (!access || !isStaffRole(access.role)) return "none";
  if (isInstructor || access.role === "owner") return "manage";
  if (access.role !== "admin") return "none";
  return access.institute.adminAssessmentAccess === "edit" ? "manage" : "view";
}

export async function getAssessmentAccess(
  assessment: OwnedAssessment,
  requester: Requester,
  reader: Reader = db
): Promise<AssessmentAccess> {
  const access = assessment.instituteId
    ? await findInstituteAccess(assessment.instituteId, requester, reader)
    : null;
  return decideAssessmentAccess(assessment, requester, access);
}

/** The condition for a list of assessments. Throws when the requester may not see that list. */
export async function assessmentsInScope(
  { scope, instituteId }: AssessmentScopeQuery,
  requester: Requester
): Promise<SQL | undefined> {
  const own = eq(assessments.instructorId, requester.id);
  if (scope === "mine") return own;
  if (scope === "institute") {
    if (!instituteId) throw new AppError("NO_INSTITUTE", "Choose an institute.", 400);
    const access = await requireInstituteStaff(instituteId, requester);
    return and(eq(assessments.instituteId, instituteId), isManager(access) ? undefined : own);
  }
  if (!isAdminRole(requester.role)) {
    throw new ForbiddenError("Only admins can see every instructor's assessments");
  }
  return undefined;
}

export async function assertCanManageAssessment(
  assessment: OwnedAssessment,
  userId: number,
  role: string,
  reader: Reader = db
): Promise<void> {
  const access = await getAssessmentAccess(assessment, { id: userId, role }, reader);
  if (access === "view") throw new ForbiddenError("Your institute lets admins see this assessment, but not change it.");
  if (access === "none") throw new ForbiddenError("Access denied to this assessment");
}

async function findAssessment(assessmentId: number): Promise<Assessment> {
  const [assessment] = await db
    .select()
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);
  if (!assessment) throw new NotFoundError("Assessment");
  return assessment;
}

/** For everything that changes the assessment, its students or its papers, or that calls the AI. */
export async function loadAssessmentForManagement(
  assessmentId: number,
  userId: number,
  role: string
): Promise<Assessment> {
  const assessment = await findAssessment(assessmentId);
  await assertCanManageAssessment(assessment, userId, role);
  return assessment;
}

/** For pages that only show it: its students, results and saved papers. */
export async function loadAssessmentForViewing(
  assessmentId: number,
  userId: number,
  role: string
): Promise<Assessment> {
  const assessment = await findAssessment(assessmentId);
  if ((await getAssessmentAccess(assessment, { id: userId, role })) === "none") {
    throw new ForbiddenError("Access denied to this assessment");
  }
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
