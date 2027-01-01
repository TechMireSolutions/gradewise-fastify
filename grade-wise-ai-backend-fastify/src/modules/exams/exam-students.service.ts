/** Who takes which subject of an exam. These are the normal enrollments of its assessments. */
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessmentAttempts, assessments, enrollments, users } from "../../db/schema.js";
import { AppError } from "../../utils/errors.js";
import { isStudentAttempt, isUsedAttempt } from "../analytics/shared.js";
import { enrollStudentsWithin, hasNotStarted } from "../assessments/assessments-enrollment.service.js";
import { enrollableStudents } from "../assessments/enrollable-students.js";
import type { Transaction } from "../auth/user-accounts.js";
import { isInClass, type Requester } from "../institutes/institute-access.js";
import { loadExam } from "./exam-access.js";
import { loadExamStudents } from "./exam-results.service.js";
import type { EnrollInExamInput, RemoveFromExamInput } from "./exams.schema.js";

/** Every student with the subjects they take. Those they have started can no longer be taken away. */
export async function getExamStudentsService(examId: number, requester: Requester) {
  await loadExam(examId, requester, "view");
  const [students, attempts] = await Promise.all([
    loadExamStudents(examId),
    db
      .selectDistinct({ studentId: assessmentAttempts.studentId, assessmentId: assessmentAttempts.assessmentId })
      .from(assessmentAttempts)
      .innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId))
      .where(and(eq(assessments.examId, examId), isStudentAttempt, isUsedAttempt)),
  ]);
  const started = new Map<number, number[]>();
  for (const { studentId, assessmentId } of attempts) started.set(studentId, [...(started.get(studentId) ?? []), assessmentId]);
  return students.map((student) => ({ ...student, startedIds: started.get(student.id) ?? [] }));
}

async function loadSubjectIds(examId: number, chosen: number[] | undefined): Promise<number[]> {
  const rows = await db
    .select({ id: assessments.id })
    .from(assessments)
    .where(and(eq(assessments.examId, examId), chosen ? inArray(assessments.id, chosen) : undefined));
  if (rows.length === 0) throw new AppError("NO_SUBJECTS", "Add a subject to this exam first.", 422);
  return rows.map(({ id }) => id);
}

/** Enrolls a class or some students. Whoever is enrolled already stays as they are. */
export async function enrollInExamService(examId: number, input: EnrollInExamInput, requester: Requester) {
  const { exam } = await loadExam(examId, requester);
  const subjectIds = await loadSubjectIds(examId, input.subjectIds);
  const allowed = await enrollableStudents(exam, requester);
  /** Students by the class they take the exam with. Without one, their newest class counts. */
  const groups = new Map<number | undefined, number[]>();
  if ("classId" in input) {
    if (!exam.instituteId) throw new AppError("NO_CLASSES", "Only an institute has classes.", 422);
    const inClass = await db
      .select({ id: users.id })
      .from(users)
      .where(and(allowed, isInClass(input.classId, exam.instituteId)));
    groups.set(input.classId, inClass.map(({ id }) => id));
    if (inClass.length === 0) throw new AppError("EMPTY_CLASS", "This class has no students you can enroll.", 422);
  } else {
    // Whoever takes other subjects already keeps that class, or one exam would compare them in two.
    const known = new Map((await loadExamStudents(examId)).map(({ id, classId }) => [id, classId ?? undefined]));
    for (const id of new Set(input.studentIds)) groups.set(known.get(id), [...(groups.get(known.get(id)) ?? []), id]);
  }
  const added = new Set<number>();
  const unavailable = new Map<number | undefined, number>();
  await db.transaction(async (trx) => {
    for (const id of subjectIds) {
      for (const [classId, studentIds] of groups) {
        const result = await enrollStudentsWithin(trx, { id, instituteId: exam.instituteId }, studentIds, allowed, classId);
        for (const studentId of result.enrolledIds) added.add(studentId);
        unavailable.set(classId, result.unavailable);
      }
    }
  });
  return { enrolled: added.size, unavailable: [...unavailable.values()].reduce((sum, count) => sum + count, 0) };
}

/** Takes students out of subjects they have not started. `kept` counts what had to stay. */
export async function removeFromExamService(examId: number, input: RemoveFromExamInput, requester: Requester) {
  await loadExam(examId, requester);
  const given = and(
    inArray(enrollments.assessmentId, await loadSubjectIds(examId, input.subjectIds)),
    inArray(enrollments.studentId, input.studentIds)
  );
  const removed = await db.delete(enrollments).where(and(given, hasNotStarted())).returning({ id: enrollments.id });
  return { removed: removed.length, kept: await db.$count(enrollments, given) };
}

/** Enrolls everyone who takes another subject of the exam, with the same class. */
export async function enrollEveryoneIn(trx: Transaction, examId: number, assessmentId: number): Promise<void> {
  await trx.execute(sql`
    insert into enrollments (assessment_id, student_id, class_id)
    select ${assessmentId}, e.student_id, max(e.class_id)
    from enrollments e
    inner join assessments a on a.id = e.assessment_id
    where a.exam_id = ${examId} and a.id <> ${assessmentId} and e.student_id <> a.instructor_id
      and (a.institute_id is null or exists (
        select 1 from institute_members m
        where m.institute_id = a.institute_id and m.user_id = e.student_id and m.role = 'student' and m.left_at is null))
    group by e.student_id
    on conflict do nothing`);
}
