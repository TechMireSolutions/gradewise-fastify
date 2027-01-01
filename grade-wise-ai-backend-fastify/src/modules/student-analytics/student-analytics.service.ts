import { db } from "../../db/index.js";
import {
  assessments,
  assessmentAttempts,
  enrollments,
  exams,
  generatedQuestions,
  institutes,
  questionBlocks,
  users,
  type QuestionBlock,
} from "../../db/schema.js";
import { eq, sql, desc, inArray, type SQL } from "drizzle-orm";
import { examWindowColumns } from "../assessments/exam-window.js";
import {
  getAttemptQuestionsWithAnswers,
  getCompletedAttempt,
  hasVisibleResult,
  visibleAttemptsOf,
} from "../analytics/shared.js";

export function summarizeAssessmentAttempts(
  list: Array<{
    id: number;
    status: string;
    score: string | null;
    completedAt: Date | null;
    isVisible?: boolean;
  }>,
  maxAttempts: number,
  expiredAbandonedIds: Set<number>
) {
  const completedList = list.filter((a) => a.status === "completed");
  const expiredAbandonedCount = list.filter(
    (a) => a.status === "abandoned" && expiredAbandonedIds.has(a.id)
  ).length;
  const attemptsUsed = completedList.length + expiredAbandonedCount;
  const pending = list.find((a) => a.status === "pending");
  const latestCompleted = completedList[0];
  const hasPendingAttempt = Boolean(pending);
  const isLocked = !hasPendingAttempt && attemptsUsed >= maxAttempts;

  return {
    attemptsUsed,
    hasPendingAttempt,
    isLocked,
    status: hasPendingAttempt ? "pending" : (latestCompleted?.status ?? null),
    score: latestCompleted?.isVisible === false ? null : (latestCompleted?.score ?? null),
    /** Handed in, but the results are not released yet. */
    isResultHidden: latestCompleted?.isVisible === false,
    completedAt: latestCompleted?.completedAt ?? null,
    attemptId: latestCompleted?.id ?? pending?.id ?? null,
  };
}

/** How many questions an attempt will have and how long it lasts, from the question blocks. */
export function examLengthColumns() {
  const sumOverBlocks = (value: SQL) =>
    sql<number>`(select coalesce(sum(${value}), 0) from ${questionBlocks} where ${questionBlocks.assessmentId} = ${assessments.id})`;
  return {
    questionCount: sumOverBlocks(sql`${questionBlocks.questionCount}`),
    durationSeconds: sumOverBlocks(sql`${questionBlocks.questionCount} * ${questionBlocks.durationPerQuestion}`),
  };
}

type MarkingRule = Pick<
  QuestionBlock,
  "questionType" | "questionCount" | "positiveMarks" | "negativeMarks" | "marking" | "settings"
>;

/** How each block of these assessments is marked. Only these columns: the others tell what the exam will ask. */
async function loadMarkingRules(assessmentIds: number[]): Promise<Map<number, MarkingRule[]>> {
  const rows = await db
    .select({
      assessmentId: questionBlocks.assessmentId,
      questionType: questionBlocks.questionType,
      questionCount: questionBlocks.questionCount,
      positiveMarks: questionBlocks.positiveMarks,
      negativeMarks: questionBlocks.negativeMarks,
      marking: questionBlocks.marking,
      settings: questionBlocks.settings,
    })
    .from(questionBlocks)
    .where(inArray(questionBlocks.assessmentId, assessmentIds))
    .orderBy(questionBlocks.position, questionBlocks.id);
  const rules = new Map<number, MarkingRule[]>();
  for (const { assessmentId, ...rule } of rows) rules.set(assessmentId, [...(rules.get(assessmentId) ?? []), rule]);
  return rules;
}

/** Zero once the moment has passed, and null when there is none. */
const secondsUntil = (moment: Date | null, now: number): number | null =>
  moment && Math.max(0, Math.ceil((moment.getTime() - now) / 1000));

export async function getStudentAssessments(studentId: number) {
  const enrolled = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      maxAttempts: assessments.maxAttempts,
      enrolledAt: enrollments.enrolledAt,
      /** Whose exam it is: a private teacher's, or an institute's. */
      instructorId: assessments.instructorId,
      instructorName: users.name,
      instituteId: assessments.instituteId,
      instituteName: institutes.name,
      examTitle: exams.title,
      isReady: assessments.isReady,
      ...examWindowColumns,
      ...examLengthColumns(),
    })
    .from(enrollments)
    .innerJoin(assessments, eq(enrollments.assessmentId, assessments.id))
    .innerJoin(users, eq(users.id, assessments.instructorId))
    .leftJoin(institutes, eq(institutes.id, assessments.instituteId))
    .leftJoin(exams, eq(exams.id, assessments.examId))
    .where(eq(enrollments.studentId, studentId))
    .orderBy(desc(enrollments.enrolledAt));

  if (enrolled.length === 0) return [];

  const markingRules = await loadMarkingRules(enrolled.map(({ id }) => id));
  const attempts = await db
    .select({
      id: assessmentAttempts.id,
      assessmentId: assessmentAttempts.assessmentId,
      status: assessmentAttempts.status,
      score: assessmentAttempts.score,
      completedAt: assessmentAttempts.completedAt,
      startedAt: assessmentAttempts.startedAt,
      isVisible: hasVisibleResult,
    })
    .from(assessmentAttempts)
    .where(eq(assessmentAttempts.studentId, studentId))
    .orderBy(desc(assessmentAttempts.startedAt), desc(assessmentAttempts.id));

  // Distinguish expired abandoned attempts (which have generated questions and
  // consume a retry) from failed-generation abandoned attempts (which have none).
  const abandonedIds = attempts.filter((a) => a.status === "abandoned").map((a) => a.id);
  const expiredAbandonedIds = new Set<number>();
  if (abandonedIds.length > 0) {
    const rows = await db
      .selectDistinct({ attemptId: generatedQuestions.attemptId })
      .from(generatedQuestions)
      .where(inArray(generatedQuestions.attemptId, abandonedIds));
    for (const row of rows) {
      expiredAbandonedIds.add(row.attemptId);
    }
  }

  const attemptsByAssessment = new Map<number, typeof attempts>();
  for (const attempt of attempts) {
    const list = attemptsByAssessment.get(attempt.assessmentId) ?? [];
    list.push(attempt);
    attemptsByAssessment.set(attempt.assessmentId, list);
  }

  const now = Date.now();
  return enrolled.map((row) => {
    const list = attemptsByAssessment.get(row.id) ?? [];
    const maxAttempts = row.maxAttempts ?? 1;
    const summary = summarizeAssessmentAttempts(list, maxAttempts, expiredAbandonedIds);

    return {
      id: row.id,
      title: row.title,
      instructorId: row.instructorId,
      instructorName: row.instructorName,
      instituteId: row.instituteId,
      instituteName: row.instituteName,
      examTitle: row.examTitle,
      isReady: row.isReady,
      enrolledAt: row.enrolledAt,
      maxAttempts,
      questionCount: Number(row.questionCount ?? 0),
      durationSeconds: Number(row.durationSeconds ?? 0),
      markingRules: markingRules.get(row.id) ?? [],
      opensAt: row.opensAt,
      closesAt: row.closesAt,
      endsAtClose: row.endsAtClose,
      // The clock of the student's computer may be wrong, so waiting is counted from here.
      opensInSeconds: secondsUntil(row.opensAt, now),
      closesInSeconds: secondsUntil(row.closesAt, now),
      ...summary,
    };
  });
}

export async function getStudentAssessmentDetail(studentId: number, assessmentId: number) {
  const attempt = await getCompletedAttempt(assessmentId, studentId, visibleAttemptsOf(studentId));
  // Only these columns: the prompt and source links reveal what the next
  // attempt will ask.
  const [assessment] = await db
    .select({
      id: assessments.id,
      title: assessments.title,
      language: assessments.language,
      maxAttempts: assessments.maxAttempts,
    })
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);

  return { assessment: assessment ?? null, attempt };
}

export async function getStudentAssessmentQuestions(studentId: number, assessmentId: number) {
  const attempt = await getCompletedAttempt(assessmentId, studentId, visibleAttemptsOf(studentId));
  return getAttemptQuestionsWithAnswers(attempt.id);
}
