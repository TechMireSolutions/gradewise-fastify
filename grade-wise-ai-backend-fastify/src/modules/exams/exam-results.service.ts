/** Loads what `exam-result.ts` needs, and shapes the results for managers and for one student. */
import { and, asc, desc, eq, exists, inArray, ne, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import {
  assessmentAttempts,
  assessments,
  enrollments,
  exams,
  generatedQuestions,
  instituteClasses,
  institutes,
  questionBlocks,
  users,
} from "../../db/schema.js";
import { hasOpenMarks, isAwaitingReview } from "../analytics/long-answer-review.js";
import { isStudentAttempt, isUsedAttempt } from "../analytics/shared.js";
import { examWindowColumns } from "../assessments/exam-window.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import { hasStudiedAt, type Requester } from "../institutes/institute-access.js";
import { getExamSettings } from "../config/site-settings.js";
import { isAttemptExpired, resolveForcedEnd } from "../student-assessments/attempt-timing.js";
import { loadExam } from "./exam-access.js";
import { average, computeExamResult, rankByClass, type SubjectWork } from "./exam-result.js";

export async function loadSubjects(examId: number) {
  const rows = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      teacherId: assessments.instructorId,
      teacherName: users.name,
      passPercent: assessments.passPercent,
      maxAttempts: assessments.maxAttempts,
      isReady: assessments.isReady,
      isExecuted: assessments.isExecuted,
      totalMarks: sql<number>`(select coalesce(sum(${questionBlocks.questionCount} * ${questionBlocks.positiveMarks}), 0)::float
        from ${questionBlocks} where ${questionBlocks.assessmentId} = ${assessments.id})`,
      ...examWindowColumns,
    })
    .from(assessments)
    .innerJoin(users, eq(users.id, assessments.instructorId))
    .leftJoin(institutes, eq(institutes.id, assessments.instituteId))
    .where(eq(assessments.examId, examId))
    .orderBy(asc(assessments.examPosition), asc(assessments.id));
  return rows;
}
type LoadedSubject = Awaited<ReturnType<typeof loadSubjects>>[number];

/**
 * The students of an exam with the subjects they take. Staff are left out: teachers are always
 * enrolled in what they wrote, and may try it.
 */
export async function loadExamStudents(examId: number) {
  const rows = await db
    .select({
      id: users.id,
      name: users.name,
      signInName: signInNameColumn,
      assessmentId: enrollments.assessmentId,
      classId: enrollments.classId,
      className: instituteClasses.name,
    })
    .from(enrollments)
    .innerJoin(assessments, eq(assessments.id, enrollments.assessmentId))
    .innerJoin(users, eq(users.id, enrollments.studentId))
    .leftJoin(instituteClasses, eq(instituteClasses.id, enrollments.classId))
    .where(
      and(
        eq(assessments.examId, examId),
        ne(enrollments.studentId, assessments.instructorId),
        // In an institute, what someone is there counts: a teacher elsewhere may be its student.
        sql`case when ${assessments.instituteId} is null then ${users.role} = 'student' else ${hasStudiedAt(assessments.instituteId)} end`
      )
    )
    .orderBy(asc(users.name), asc(users.id), asc(assessments.examPosition));

  const students = new Map<
    number,
    { id: number; name: string; signInName: string | null; classId: number | null; className: string | null; subjectIds: number[] }
  >();
  for (const { assessmentId, ...person } of rows) {
    const student = students.get(person.id) ?? { ...person, subjectIds: [] };
    student.classId ??= person.classId;
    student.className ??= person.className;
    student.subjectIds.push(assessmentId);
    students.set(person.id, student);
  }
  return [...students.values()];
}

/** What every student did, by student and then by subject. */
async function loadWork(subjects: LoadedSubject[], now: Date): Promise<Map<number, Map<number, SubjectWork>>> {
  const byStudent = new Map<number, Map<number, SubjectWork>>();
  if (subjects.length === 0) return byStudent;
  const byId = new Map(subjects.map((subject) => [subject.id, subject]));
  const ofQuestions = <T>(value: ReturnType<typeof sql>) =>
    sql<T>`(select ${value} from ${generatedQuestions} where ${generatedQuestions.attemptId} = ${assessmentAttempts.id})`;
  const attempts = await db
    .select({
      assessmentId: assessmentAttempts.assessmentId,
      studentId: assessmentAttempts.studentId,
      status: assessmentAttempts.status,
      score: assessmentAttempts.score,
      startedAt: assessmentAttempts.startedAt,
      closesAt: assessmentAttempts.closesAt,
      totalMarks: ofQuestions<number>(sql`coalesce(sum(${generatedQuestions.positiveMarks}), 0)::float`),
      durationSeconds: ofQuestions<number>(sql`coalesce(sum(${generatedQuestions.durationPerQuestion}), 0)::int`),
      writtenAt: ofQuestions<Date | null>(sql`max(${generatedQuestions.createdAt})`).mapWith(generatedQuestions.createdAt),
      isGrading: hasOpenMarks,
      isAwaitingReview,
    })
    .from(assessmentAttempts)
    // The join makes Drizzle write table names, which the subqueries need.
    .innerJoin(assessments, eq(assessments.id, assessmentAttempts.assessmentId))
    .where(and(inArray(assessmentAttempts.assessmentId, [...byId.keys()]), isStudentAttempt, isUsedAttempt))
    .orderBy(desc(assessmentAttempts.completedAt), desc(assessmentAttempts.id));

  const { graceSeconds } = await getExamSettings();
  for (const attempt of attempts) {
    const subject = byId.get(attempt.assessmentId);
    if (!subject) continue;
    const ofStudent = byStudent.get(attempt.studentId) ?? new Map<number, SubjectWork>();
    byStudent.set(attempt.studentId, ofStudent);
    const work = ofStudent.get(subject.id) ?? { latest: null, isRunning: false, attemptsUsed: 0 };
    ofStudent.set(subject.id, work);
    work.attemptsUsed += 1;
    if (attempt.status === "completed" && !work.latest) {
      const { score, totalMarks, isGrading, isAwaitingReview: awaitsReview } = attempt;
      work.latest = { score: Number(score ?? 0), totalMarks, isGrading, isAwaitingReview: awaitsReview };
    }
    if (attempt.status === "pending") {
      // Nobody closes an attempt that was left behind until its student comes back.
      const isClosed = subject.closesAt !== null && subject.closesAt <= now;
      const start = attempt.writtenAt && attempt.writtenAt > attempt.startedAt ? attempt.writtenAt : attempt.startedAt;
      const isExpired = isAttemptExpired(start, attempt.durationSeconds, now, graceSeconds, resolveForcedEnd(attempt.closesAt, subject));
      if (!isExpired && (attempt.durationSeconds > 0 || !isClosed)) work.isRunning = true;
    }
  }
  return byStudent;
}

/** Everyone's result with their rank, best known first within the exam's own order of names. */
async function computeResults(examId: number, now = new Date()) {
  const [subjects, students] = await Promise.all([loadSubjects(examId), loadExamStudents(examId)]);
  const work = await loadWork(subjects, now);
  const results = rankByClass(
    students.map(({ subjectIds, ...student }) => ({
      ...student,
      ...computeExamResult(
        subjects.filter(({ id }) => subjectIds.includes(id)),
        work.get(student.id) ?? new Map(),
        now
      ),
    }))
  );
  return { subjects, results };
}

/** For whoever may see the exam. `unfinished` and `grading` are what a release would show too early. */
export async function getExamResultsService(examId: number, requester: Requester) {
  await loadExam(examId, requester, "view");
  const { subjects, results } = await computeResults(examId);
  const isIn = (state: string) => results.filter((student) => student.subjects.some((subject) => subject.state === state)).length;
  return {
    average: average(results.map(({ percentage }) => percentage)),
    passed: results.filter(({ isPassed }) => isPassed === true).length,
    failed: results.filter(({ isPassed }) => isPassed === false).length,
    unfinished: isIn("open"),
    grading: isIn("grading"),
    subjects: subjects.map(({ id, title, teacherName, passPercent }) => {
      const own = results.flatMap((student) => student.subjects.filter((subject) => subject.id === id));
      return {
        id,
        title,
        teacherName,
        passPercent,
        students: own.length,
        average: average(own.map(({ percentage }) => percentage)),
        passed: own.filter(({ isPassed }) => isPassed === true).length,
        absent: own.filter(({ state }) => state === "absent").length,
      };
    }),
    students: results,
  };
}

const MAX_NEWEST_EXAMS = 10;

/** The newest exams of an institute with the same figures as their own pages. Check access first. */
export async function getNewestExams(instituteId: number, classId?: number) {
  const rows = await db
    .select({ id: exams.id, title: exams.title })
    .from(exams)
    .where(eq(exams.instituteId, instituteId))
    .orderBy(desc(exams.createdAt), desc(exams.id))
    .limit(MAX_NEWEST_EXAMS);
  const list = [];
  // One after another, so that a page of figures does not take every database connection.
  for (const exam of rows) {
    const { subjects, results } = await computeResults(exam.id);
    const own = classId ? results.filter((student) => student.classId === classId) : results;
    if (own.length === 0) continue;
    list.push({
      ...exam,
      subjects: subjects.length,
      students: own.length,
      average: average(own.map(({ percentage }) => percentage)),
      passed: own.filter(({ isPassed }) => isPassed === true).length,
      failed: own.filter(({ isPassed }) => isPassed === false).length,
      isFinal: own.every(({ isFinal }) => isFinal),
    });
  }
  return list;
}

/**
 * The exams one student takes, each with their own result only, once it may be seen. With an
 * `instituteId`, only those of that institute.
 */
export async function getStudentExams(studentId: number, instituteId?: number) {
  const takes = exists(
    db
      .select({ id: enrollments.id })
      .from(enrollments)
      .innerJoin(assessments, eq(assessments.id, enrollments.assessmentId))
      .where(
        and(eq(enrollments.studentId, studentId), eq(assessments.examId, exams.id))
      )
  );
  const rows = await db
    .select({ exam: exams, instituteName: institutes.name, instructorName: users.name })
    .from(exams)
    .leftJoin(institutes, eq(institutes.id, exams.instituteId))
    .leftJoin(users, eq(users.id, exams.ownerId))
    .where(and(takes, instituteId ? eq(exams.instituteId, instituteId) : undefined))
    .orderBy(desc(exams.createdAt));

  const list = await Promise.all(
    rows.map(async ({ exam, instituteName, instructorName }) => {
      const { subjects, results } = await computeResults(exam.id);
      // Teachers are enrolled in what they wrote, but are not students of the exam.
      const own = results.find(({ id }) => id === studentId);
      if (!own) return null;
      const titles = new Map(subjects.map(({ id, title, passPercent }) => [id, { title, passPercent }]));
      const about = {
        id: exam.id,
        title: exam.title,
        instituteId: exam.instituteId,
        instituteName,
        instructorId: exam.ownerId,
        instructorName,
      };
      const isReleased = exam.releaseMode === "at_once" || exam.releasedAt !== null;
      if (!isReleased) {
        return {
          ...about,
          isReleased,
          subjects: own.subjects.map(({ id, state }) => ({
            id,
            title: titles.get(id)?.title,
            state: state === "done" || state === "grading" ? "submitted" : state,
          })),
        };
      }
      const { score, totalMarks, percentage, isFinal, isPassed, rank, rankedCount, classAverage } = own;
      return {
        ...about,
        isReleased,
        score, totalMarks, percentage, isFinal, isPassed, rank, rankedCount, classAverage,
        subjects: own.subjects.map((subject) => ({ ...subject, ...titles.get(subject.id) })),
      };
    })
  );
  return list.filter((exam) => exam !== null);
}
