/** Who may see and change a shared exam. Its subjects follow `decideAssessmentAccess`. */
import { eq } from "drizzle-orm";
import { isAdminRole } from "../../constants/roles.js";
import { db } from "../../db/index.js";
import { exams, type Exam } from "../../db/schema.js";
import { ForbiddenError, NotFoundError } from "../../utils/errors.js";
import {
  findInstituteAccess,
  isStaffRole,
  type InstituteAccess,
  type Requester,
} from "../institutes/institute-access.js";

export type ExamAccess = "manage" | "view" | "none";

/** `access` is the requester's place in the exam's institute, or null for a private exam. */
export function decideExamAccess(
  exam: Pick<Exam, "instituteId" | "ownerId">,
  requester: Requester,
  access: Pick<InstituteAccess, "role" | "institute"> | null
): ExamAccess {
  if (isAdminRole(requester.role)) return "manage";
  const isOwn = exam.ownerId === requester.id;
  if (!exam.instituteId) return isOwn ? "manage" : "none";
  if (!access || !isStaffRole(access.role)) return "none";
  if (isOwn || access.role === "owner") return "manage";
  if (access.role !== "admin") return "none";
  return access.institute.adminAssessmentAccess === "edit" ? "manage" : "view";
}

/** Whether this person runs exams for the whole institute, and not only from their own assessments. */
export const runsInstituteExams = ({ role, isSiteAdmin, institute }: InstituteAccess): boolean =>
  isSiteAdmin || role === "owner" || (role === "admin" && institute.adminAssessmentAccess === "edit");

/** Outsiders get the same answer whether or not the exam exists. */
export async function loadExam(
  examId: number,
  requester: Requester,
  needed: "view" | "manage" = "manage"
): Promise<{ exam: Exam; canManage: boolean }> {
  const [exam] = await db.select().from(exams).where(eq(exams.id, examId)).limit(1);
  if (!exam) throw new NotFoundError("Exam");
  const access = exam.instituteId ? await findInstituteAccess(exam.instituteId, requester) : null;
  const allowed = decideExamAccess(exam, requester, access);
  if (allowed === "none") throw new NotFoundError("Exam");
  if (needed === "manage" && allowed !== "manage") {
    throw new ForbiddenError("Your institute lets admins see this exam, but not change it.");
  }
  return { exam, canManage: allowed === "manage" };
}
