/** Exams written ahead of an opening time: which ones are needed, and handing one to its student. */
import { and, eq, exists, gt, isNotNull, isNull, lte, lt, desc, ne, or, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import {
  assessmentAttempts,
  assessments,
  enrollments,
  preparedExams,
  users,
  type Assessment,
  type Passage,
  type QuestionBlock,
} from "../../db/schema.js";
import { isAsyncJobsRequested } from "../../config/env.js";
import { LANGUAGE_CODES } from "../../constants/languages.js";
import { isRedisEnabled } from "../../lib/redis.js";
import { loadQuestionBlocks } from "../assessments/assessments-common.js";
import { hasUnreadSources, loadSourceVersions } from "../assessments/source-store.js";
import { loadPassages } from "../assessments/passages.service.js";
import { hasNotStarted } from "../assessments/assessments-enrollment.service.js";
import { getExamFingerprint } from "./exam-fingerprint.js";
import { loadAttemptQuestions, saveExam, writeExam } from "./generation.js";

/** Long enough for a few hundred students, short enough that few edits come after it. */
export const PREPARE_AHEAD_MS = 2 * 60 * 60 * 1000;
/** Every edit makes the exams worthless, so wait until the instructor seems to be done, unless time runs out. */
const SETTLE_MS = 10 * 60 * 1000;
const LAST_CALL_MS = 30 * 60 * 1000;
/** Stopped students cannot sign in to take it. */
const isStudentActive = () =>
  exists(
    db.select({ id: users.id }).from(users).where(and(eq(users.id, enrollments.studentId), isNull(users.stoppedAt)))
  );

const KEEP_UNUSED_MS = 30 * 24 * 60 * 60 * 1000;

export type PreparationJob = { assessmentId: number; studentId: number };

async function loadFingerprint(assessmentId: number): Promise<string | null> {
  const [assessment] = await db.select().from(assessments).where(eq(assessments.id, assessmentId)).limit(1);
  if (!assessment) return null;
  const blocks = await loadQuestionBlocks(assessmentId);
  return getExamFingerprint(assessment, blocks, await loadPassages(assessmentId), await loadSourceVersions(assessmentId));
}

/** Students whose exam opens soon and is not written yet. The owner is left out: they are always enrolled. */
export async function findExamsToPrepare(now = new Date()): Promise<PreparationJob[]> {
  const at = (ms: number) => new Date(now.getTime() + ms);
  const due = await db
    .select({ id: assessments.id })
    .from(assessments)
    .where(
      and(
        assessments.isReady,
        gt(assessments.opensAt, now),
        lte(assessments.opensAt, at(PREPARE_AHEAD_MS)),
        or(lte(assessments.updatedAt, at(-SETTLE_MS)), lte(assessments.opensAt, at(LAST_CALL_MS)))
      )
    )
    .orderBy(assessments.opensAt);

  const jobs: PreparationJob[] = [];
  for (const { id } of due) {
    // They would be written again as soon as the last source is ready.
    if (await hasUnreadSources(id)) continue;
    const fingerprint = (await loadFingerprint(id)) ?? "";
    const missing = await db
      .select({ assessmentId: enrollments.assessmentId, studentId: enrollments.studentId })
      .from(enrollments)
      .innerJoin(assessments, eq(assessments.id, enrollments.assessmentId))
      .leftJoin(
        preparedExams,
        and(
          eq(preparedExams.assessmentId, enrollments.assessmentId),
          eq(preparedExams.studentId, enrollments.studentId),
          eq(preparedExams.fingerprint, fingerprint)
        )
      )
      .where(
        and(
          eq(enrollments.assessmentId, id),
          ne(enrollments.studentId, assessments.instructorId),
          isNull(preparedExams.id),
          isStudentActive(),
          hasNotStarted()
        )
      );
    jobs.push(...missing);
  }
  return jobs;
}

/** The language of the student's last exam, because they choose it only at the start. */
async function guessLanguage(studentId: number, fallback: string): Promise<string> {
  const [last] = await db
    .select({ language: assessmentAttempts.language })
    .from(assessmentAttempts)
    .where(eq(assessmentAttempts.studentId, studentId))
    .orderBy(desc(assessmentAttempts.id))
    .limit(1);
  const language = last?.language ?? fallback;
  return LANGUAGE_CODES.find((code) => code === language) ?? "en";
}

/** Writes one student's exam, unless it is no longer needed: the job may have waited in the queue. */
export async function prepareExamFor({ assessmentId, studentId }: PreparationJob): Promise<void> {
  const [wanted] = await db
    .select({ language: assessments.language })
    .from(enrollments)
    .innerJoin(assessments, eq(assessments.id, enrollments.assessmentId))
    .where(
      and(
        eq(enrollments.assessmentId, assessmentId),
        eq(enrollments.studentId, studentId),
        isStudentActive(),
        isNotNull(assessments.opensAt),
        or(isNull(assessments.closesAt), gt(assessments.closesAt, new Date())),
        hasNotStarted()
      )
    )
    .limit(1);
  if (!wanted) return;

  const mine = and(eq(preparedExams.assessmentId, assessmentId), eq(preparedExams.studentId, studentId));
  const [existing] = await db.select({ fingerprint: preparedExams.fingerprint }).from(preparedExams).where(mine).limit(1);
  if (existing && existing.fingerprint === (await loadFingerprint(assessmentId))) return;

  const language = await guessLanguage(studentId, wanted.language);
  const values = { language, ...(await writeExam(assessmentId, language)), createdAt: new Date() };
  await db
    .insert(preparedExams)
    .values({ assessmentId, studentId, ...values })
    .onConflictDoUpdate({ target: [preparedExams.assessmentId, preparedExams.studentId], set: values });
}

/**
 * Gives the attempt the exam that was prepared for its student. Returns false when there is
 * none, or when it is in another language or was written before an edit.
 */
export async function takePreparedExam(
  attempt: { attemptId: number; assessmentId: number; language: string },
  studentId: number
): Promise<boolean> {
  const { assessmentId, language } = attempt;
  const mine = and(
    eq(preparedExams.assessmentId, assessmentId),
    eq(preparedExams.studentId, studentId),
    eq(preparedExams.language, language)
  );
  const [found] = await db.select({ fingerprint: preparedExams.fingerprint }).from(preparedExams).where(mine).limit(1);
  if (!found || found.fingerprint !== (await loadFingerprint(assessmentId))) return false;

  const isTaken = await db.transaction(async (trx) => {
    // Two starts at once cannot both use it: the second one waits here and finds nothing.
    const [exam] = await trx
      .delete(preparedExams)
      .where(and(mine, eq(preparedExams.fingerprint, found.fingerprint)))
      .returning({ questions: preparedExams.questions, passages: preparedExams.passages });
    if (!exam) return false;
    await saveExam(trx, attempt, exam);
    return true;
  });
  return isTaken || (await loadAttemptQuestions(attempt.attemptId)).length > 0;
}

/** Removes exams nobody can use any more. */
export async function removeUnusedPreparedExams(now = new Date()): Promise<void> {
  const closed = db.select({ id: assessments.id }).from(assessments).where(lte(assessments.closesAt, now));
  await db
    .delete(preparedExams)
    .where(
      or(
        sql`${preparedExams.assessmentId} in ${closed}`,
        lt(preparedExams.createdAt, new Date(now.getTime() - KEEP_UNUSED_MS))
      )
    );
}

/** How many exams are ready, or null when none are being prepared: nothing opens soon, or there is no worker. */
export async function countPreparedExams(
  assessment: Assessment,
  blocks: QuestionBlock[],
  passages: Passage[],
  now = Date.now()
): Promise<number | null> {
  const opensIn = (assessment.opensAt?.getTime() ?? 0) - now;
  if (opensIn <= 0 || opensIn > PREPARE_AHEAD_MS || !isAsyncJobsRequested() || !isRedisEnabled()) return null;
  const fingerprint = getExamFingerprint(assessment, blocks, passages, await loadSourceVersions(assessment.id));
  return db.$count(
    preparedExams,
    and(eq(preparedExams.assessmentId, assessment.id), eq(preparedExams.fingerprint, fingerprint))
  );
}
