import { and, desc, eq, isNull, max, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessmentAttempts, assessments, enrollments, exams, users, type Exam } from "../../db/schema.js";
import { AppError, ConflictError, ForbiddenError, NotFoundError } from "../../utils/errors.js";
import { isStudentAttempt, isUsedAttempt } from "../analytics/shared.js";
import { assertCanManageAssessment } from "../assessments/assessments-common.js";
import { enrollOwner, hasNotStarted } from "../assessments/assessments-enrollment.service.js";
import { assertValidWindow } from "../assessments/exam-window.js";
import type { Transaction } from "../auth/user-accounts.js";
import {
  isManager,
  isStaffRole,
  mayCreateAssessments,
  requireInstituteStaff,
  subqueryColumn,
  type Requester,
} from "../institutes/institute-access.js";
import { findActiveMember } from "../institutes/institute-members.js";
import { loadExam, runsInstituteExams } from "./exam-access.js";
import { enrollEveryoneIn } from "./exam-students.service.js";
import { loadSubjects } from "./exam-results.service.js";
import type { AddSubjectInput, CreateExamInput, UpdateExamInput, UpdateSubjectInput } from "./exams.schema.js";

const MAX_SUBJECTS = 20;

const isReleased = ({ releaseMode, releasedAt }: Pick<Exam, "releaseMode" | "releasedAt">) =>
  releaseMode === "at_once" || releasedAt !== null;

const describeExam = (exam: Exam) => ({
  id: exam.id,
  title: exam.title,
  instituteId: exam.instituteId,
  /** Whose assessments it combines, or null when the institute runs it. */
  ownerId: exam.ownerId,
  /** Whether the institute runs it and assigns its subjects to teachers. */
  isShared: exam.ownerId === null,
  releaseMode: exam.releaseMode,
  releasedAt: exam.releasedAt,
  isReleased: isReleased(exam),
  createdAt: exam.createdAt,
});

/** The requester's private exams, or those of an institute: all of them for managers, their own for teachers. */
export async function listExamsService(instituteId: number | undefined, requester: Requester) {
  const own = eq(exams.ownerId, requester.id);
  const access = instituteId ? await requireInstituteStaff(instituteId, requester) : null;
  const condition = access
    ? and(eq(exams.instituteId, access.institute.id), isManager(access) ? undefined : own)
    : and(isNull(exams.instituteId), own);
  const rows = await db
    .select({
      exam: exams,
      ownerName: users.name,
      subjects: subqueryColumn<{ title: string; isReady: boolean }[]>(sql`(
        select coalesce(json_agg(json_build_object('title', ${assessments.title}, 'isReady', ${assessments.isReady})
          order by ${assessments.examPosition}), '[]'::json)
        from ${assessments} where ${assessments.examId} = ${exams.id})`),
    })
    .from(exams)
    .leftJoin(users, eq(users.id, exams.ownerId))
    .where(condition)
    .orderBy(desc(exams.createdAt), desc(exams.id));
  return rows.map(({ exam, ownerName, subjects }) => ({ ...describeExam(exam), ownerName, subjects }));
}

export async function getExamService(examId: number, requester: Requester) {
  const { exam, canManage } = await loadExam(examId, requester, "view");
  return { ...describeExam(exam), canManage, subjects: await loadSubjects(examId) };
}

/** Managers create an exam for the whole institute. A teacher creates one from their own assessments. */
export async function createExamService({ instituteId, ...input }: CreateExamInput, requester: Requester) {
  let ownerId: number | null = requester.id;
  if (instituteId) {
    const access = await requireInstituteStaff(instituteId, requester);
    if (runsInstituteExams(access)) ownerId = null;
    else if (!mayCreateAssessments(access)) {
      throw new ForbiddenError("In this institute, only the owner and admins create exams.");
    }
  }
  const [created] = await db.insert(exams).values({ ...input, instituteId: instituteId ?? null, ownerId }).returning();
  if (!created) throw new AppError("CREATE_FAILED", "Failed to create the exam", 500);
  return describeExam(created);
}

export async function updateExamService(examId: number, input: UpdateExamInput, requester: Requester) {
  await loadExam(examId, requester);
  const { isReleased: release, ...changes } = input;
  await db
    .update(exams)
    .set({
      ...changes,
      // Set again on purpose, so that an empty request changes nothing instead of failing.
      id: examId,
      ...(release !== undefined && { releasedAt: release ? new Date() : null }),
    })
    .where(eq(exams.id, examId));
  return getExamService(examId, requester);
}

// ─── Subjects ─────────────────────────────────────────────────────────────────

/** Lets changes to one exam's subjects run one after the other. */
async function lockExam(trx: Transaction, examId: number): Promise<Exam> {
  const [exam] = await trx.select().from(exams).where(eq(exams.id, examId)).for("update");
  if (!exam) throw new NotFoundError("Exam");
  return exam;
}

/** Who writes a subject: any member of staff in the institute's exam, or else only the exam's owner. */
async function resolveTeacher(trx: Transaction, exam: Exam, teacherId: number | undefined): Promise<number> {
  if (exam.ownerId !== null) {
    if (teacherId !== undefined && teacherId !== exam.ownerId) {
      throw new ForbiddenError("This exam holds only its teacher's own assessments. Create a new exam to share it with colleagues.");
    }
    return exam.ownerId;
  }
  const member = teacherId && exam.instituteId ? await findActiveMember(trx, exam.instituteId, teacherId) : undefined;
  if (!member || !isStaffRole(member.role)) {
    throw new AppError("TEACHER_REQUIRED", "Choose a teacher of this institute for the subject.", 422);
  }
  return member.userId;
}

export async function addSubjectService(examId: number, input: AddSubjectInput, requester: Requester) {
  await loadExam(examId, requester);
  return db.transaction(async (trx) => {
    const exam = await lockExam(trx, examId);
    const [existing] = await trx
      .select({ total: sql<number>`count(*)::int`, last: max(assessments.examPosition) })
      .from(assessments)
      .where(eq(assessments.examId, examId));
    if ((existing?.total ?? 0) >= MAX_SUBJECTS) {
      throw new AppError("TOO_MANY_SUBJECTS", `An exam can have ${MAX_SUBJECTS} subjects.`, 422);
    }
    const place = { examId, examPosition: (existing?.last ?? 0) + 1, isAssigned: exam.ownerId === null };

    if ("assessmentId" in input) {
      const [assessment] = await trx.select().from(assessments).where(eq(assessments.id, input.assessmentId)).for("update");
      if (!assessment) throw new NotFoundError("Assessment");
      await assertCanManageAssessment(assessment, requester.id, requester.role, trx);
      if (assessment.examId) throw new ConflictError("This assessment already belongs to an exam.");
      if (assessment.instituteId !== exam.instituteId) {
        throw new AppError("WRONG_INSTITUTE", "Only assessments of the same institute can be in one exam.", 422);
      }
      if (exam.ownerId !== null) await resolveTeacher(trx, exam, assessment.instructorId);
      await trx.update(assessments).set({ ...place, passPercent: input.passPercent }).where(eq(assessments.id, assessment.id));
      return { id: assessment.id };
    }

    const { teacherId, ...details } = input;
    assertValidWindow(details);
    const instructorId = await resolveTeacher(trx, exam, teacherId);
    const [created] = await trx
      .insert(assessments)
      .values({ ...details, ...place, instructorId, instituteId: exam.instituteId, isReady: false })
      .returning({ id: assessments.id });
    if (!created) throw new AppError("CREATE_FAILED", "Failed to add the subject", 500);
    await enrollOwner(trx, created.id, instructorId);
    // Everyone takes every subject until a manager says otherwise.
    await enrollEveryoneIn(trx, examId, created.id);
    return created;
  });
}

const isSubject = (examId: number, assessmentId: number) =>
  and(eq(assessments.id, assessmentId), eq(assessments.examId, examId));

export async function updateSubjectService(
  examId: number,
  assessmentId: number,
  { teacherId, ...details }: UpdateSubjectInput,
  requester: Requester
): Promise<void> {
  await loadExam(examId, requester);
  assertValidWindow(details);
  await db.transaction(async (trx) => {
    const exam = await lockExam(trx, examId);
    const [subject] = await trx.select().from(assessments).where(isSubject(examId, assessmentId)).for("update");
    if (!subject) throw new NotFoundError("Subject");
    const isMoved = teacherId !== undefined && teacherId !== subject.instructorId;
    const instructorId = isMoved ? await resolveTeacher(trx, exam, teacherId) : subject.instructorId;
    await trx
      .update(assessments)
      .set({ ...details, instructorId, revision: subject.revision + 1, updatedAt: new Date() })
      .where(eq(assessments.id, assessmentId));
    if (!isMoved) return;
    await trx
      .delete(enrollments)
      .where(and(eq(enrollments.assessmentId, assessmentId), eq(enrollments.studentId, subject.instructorId), hasNotStarted()));
    await enrollOwner(trx, assessmentId, instructorId);
  });
}

/**
 * Takes a subject out of its exam. One that was never written is deleted. The others stay as
 * assessments of their own; the institute's lose the students who have not started.
 */
async function detach(trx: Transaction, exam: Exam, subject: typeof assessments.$inferSelect): Promise<void> {
  if (!subject.isReady) {
    await trx.delete(assessments).where(eq(assessments.id, subject.id));
    return;
  }
  if (!isReleased(exam)) {
    const [started] = await trx
      .select({ id: assessmentAttempts.id })
      .from(assessmentAttempts)
      .where(and(eq(assessmentAttempts.assessmentId, subject.id), isStudentAttempt, isUsedAttempt))
      .limit(1);
    // Outside the exam nothing would hold the results back any more.
    if (started) throw new ConflictError(`Students have already taken ${subject.title}. Release the results first.`);
  }
  if (subject.isAssigned) {
    await trx
      .delete(enrollments)
      .where(
        and(
          eq(enrollments.assessmentId, subject.id),
          sql`${enrollments.studentId} <> ${subject.instructorId}`,
          hasNotStarted()
        )
      );
  }
  await trx
    .update(assessments)
    .set({ examId: null, examPosition: 0, passPercent: null, isAssigned: false })
    .where(eq(assessments.id, subject.id));
}

export async function removeSubjectService(examId: number, assessmentId: number, requester: Requester): Promise<void> {
  await loadExam(examId, requester);
  await db.transaction(async (trx) => {
    const exam = await lockExam(trx, examId);
    const [subject] = await trx.select().from(assessments).where(isSubject(examId, assessmentId)).for("update");
    if (!subject) throw new NotFoundError("Subject");
    await detach(trx, exam, subject);
  });
}

export async function deleteExamService(examId: number, requester: Requester): Promise<void> {
  await loadExam(examId, requester);
  await db.transaction(async (trx) => {
    const exam = await lockExam(trx, examId);
    const subjects = await trx.select().from(assessments).where(eq(assessments.examId, examId)).for("update");
    for (const subject of subjects) await detach(trx, exam, subject);
    await trx.delete(exams).where(eq(exams.id, examId));
  });
}
