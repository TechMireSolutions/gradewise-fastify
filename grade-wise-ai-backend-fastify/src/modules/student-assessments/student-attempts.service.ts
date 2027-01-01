import { db } from "../../db/index.js";
import {
  type AssessmentAttempt,
  type GeneratedQuestion,
  enrollments,
  assessmentAttempts,
} from "../../db/schema.js";
import { and, eq, sql } from "drizzle-orm";
import { ForbiddenError, NotFoundError, AppError } from "../../utils/errors.js";
import { hasRole } from "../../constants/roles.js";
import { isAsyncJobsRequested } from "../../config/env.js";
import { isRedisEnabled } from "../../lib/redis.js";
import { enqueueAssessmentGeneration } from "../../queue/index.js";
import {
  sanitizeQuestion,
  generateQuestionsForAttempt,
  loadAttemptQuestions,
  abandonAttempt,
  closeUnlessWritten,
  isNotReadyCode,
  resolveExamKey,
  NOT_READY_MESSAGE,
} from "./generation.js";
import {
  computeTotalDurationSeconds,
  resolveEffectiveStartTime,
  computeRemainingSeconds,
  isAttemptExpired,
  resolveForcedEnd,
  type ExamWindow,
} from "./attempt-timing.js";
import { assertExamIsOpen, EXAM_CLOSED_MESSAGE, loadExamRules } from "../assessments/exam-window.js";
import { type AttemptPassage, loadAttemptPassages } from "./attempt-passages.js";
import { takePreparedExam } from "./prepared-exams.js";
import { isUsedAttempt } from "../analytics/shared.js";
import type { Transaction } from "../auth/user-accounts.js";
import { getExamSettings } from "../config/site-settings.js";
import { findInstituteAccess, isStaffRole } from "../institutes/institute-access.js";

const useAsyncJobs = () =>
  isAsyncJobsRequested() && isRedisEnabled();

type AttemptTimes = Pick<AssessmentAttempt, "startedAt" | "closesAt">;

/** Questions and passages, plus the authoritative timing the client needs to run the exam. */
async function buildExamSession(
  attempt: AttemptTimes & Pick<AssessmentAttempt, "id">,
  questions: GeneratedQuestion[],
  window: ExamWindow
) {
  const passages: AttemptPassage[] = await loadAttemptPassages(attempt.id, questions);
  const durationSeconds = computeTotalDurationSeconds(questions);
  const effectiveStart = resolveEffectiveStartTime(attempt.startedAt, questions);
  const forcedEnd = resolveForcedEnd(attempt.closesAt, window);
  return {
    questions: questions.map(sanitizeQuestion),
    passages,
    durationSeconds,
    duration: Math.max(1, Math.ceil(durationSeconds / 60)),
    remainingSeconds: computeRemainingSeconds(effectiveStart, durationSeconds, undefined, forcedEnd),
  };
}

type ExamStart = { attemptId: number; status: string; language: string } & (
  | Awaited<ReturnType<typeof buildExamSession>>
  | { questions: [] }
);

export async function isExamExpired(attempt: AttemptTimes, questions: GeneratedQuestion[], window: ExamWindow): Promise<boolean> {
  return isAttemptExpired(
    resolveEffectiveStartTime(attempt.startedAt, questions),
    computeTotalDurationSeconds(questions),
    new Date(),
    (await getExamSettings()).graceSeconds,
    resolveForcedEnd(attempt.closesAt, window)
  );
}

/**
 * Whether this is a member of staff trying the exam, whose results stay out of the class figures.
 * In an institute that depends on what they are there: a teacher elsewhere may be its student.
 */
async function isTakenByStaff(
  trx: Transaction,
  instituteId: number | null,
  student: { id: number; role: string }
): Promise<boolean> {
  if (!instituteId) return hasRole(student.role, "instructor");
  const access = await findInstituteAccess(instituteId, student, trx);
  if (access?.role === "student") return false;
  if (access && (access.isSiteAdmin || isStaffRole(access.role))) return true;
  throw new ForbiddenError("You no longer belong to the institute that gives this exam.");
}

// ─── Start Assessment ────────────────────────────────────────────────────────

/** Generation running in this process, by attempt. */
const runningGenerations = new Map<number, { language: string; done: Promise<void> }>();

/**
 * Generates the questions, or waits for the run already doing so: pressing
 * Start twice must not pay for the same exam twice. Returns the exam language.
 */
async function generateOnce(input: {
  attemptId: number;
  assessmentId: number;
  language: string;
}): Promise<string> {
  const running = runningGenerations.get(input.attemptId);
  if (running) {
    await running.done;
    return running.language;
  }
  const done = generateQuestionsForAttempt(input);
  runningGenerations.set(input.attemptId, { language: input.language, done });
  try {
    await done;
    return input.language;
  } finally {
    runningGenerations.delete(input.attemptId);
  }
}

export async function startAssessmentService(
  studentId: number,
  assessmentId: number,
  language = "en",
  role = "student"
): Promise<ExamStart> {
  // Serialize concurrent starts for the same enrollment: locking the
  // enrollment row guarantees only one pending attempt can be created.
  const { attempt, rules } = await db.transaction(async (trx) => {
    const [enrollment] = await trx
      .select()
      .from(enrollments)
      .where(
        and(
          eq(enrollments.assessmentId, assessmentId),
          eq(enrollments.studentId, studentId)
        )
      )
      .limit(1)
      .for("update");

    if (!enrollment) {
      throw new ForbiddenError("You are not enrolled in this assessment.");
    }

    const rules = await loadExamRules(assessmentId, trx);
    const [pending] = await trx
      .select()
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessmentId, assessmentId),
          eq(assessmentAttempts.studentId, studentId),
          eq(assessmentAttempts.status, "pending")
        )
      )
      .limit(1);

    if (pending) return { attempt: pending, rules };

    const now = new Date();
    assertExamIsOpen(rules, now);
    if (!rules.isReady) throw new ForbiddenError("The questions of this exam are not ready yet. Please try again later.");
    const maxAttempts = rules.maxAttempts ?? 1;
    const [usage] = await trx
      .select({ count: sql<number>`count(*)::int` })
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessmentId, assessmentId),
          eq(assessmentAttempts.studentId, studentId),
          isUsedAttempt
        )
      );
    if ((usage?.count ?? 0) >= maxAttempts) {
      throw new ForbiddenError(
        `You have reached the maximum number of attempts (${maxAttempts}) for this assessment.`
      );
    }

    const isStaff = await isTakenByStaff(trx, rules.instituteId, { id: studentId, role });
    // startedAt is set here rather than by the database default so exam
    // deadlines do not depend on the database session timezone.
    const [created] = await trx
      .insert(assessmentAttempts)
      .values({
        assessmentId,
        studentId,
        language,
        status: "pending",
        startedAt: now,
        closesAt: rules.endsAtClose ? rules.closesAt : null,
        isStaff,
      })
      .returning();

    if (!created) throw new AppError("CREATE_FAILED", "Failed to start assessment", 500);
    return { attempt: created, rules };
  });
  const attemptId = attempt.id;

  const existingQuestions = await loadAttemptQuestions(attemptId);
  if (existingQuestions.length > 0) {
    if (await isExamExpired(attempt, existingQuestions, rules)) {
      await abandonAttempt(attemptId);
      throw new AppError(
        "ATTEMPT_EXPIRED",
        "The time limit for this attempt has passed, so it has been closed.",
        400
      );
    }
    return {
      attemptId,
      ...(await buildExamSession(attempt, existingQuestions, rules)),
      status: "pending",
      language: attempt.language,
    };
  }

  const forcedEnd = resolveForcedEnd(attempt.closesAt, rules);
  if (forcedEnd && forcedEnd <= new Date() && !(await closeUnlessWritten(attemptId))) {
    throw new ForbiddenError(EXAM_CLOSED_MESSAGE);
  }

  try {
    return await prepareExam({ attemptId, assessmentId, language }, attempt, rules);
  } catch (err) {
    // Another run, such as a job that was queued after all, may have written the exam meanwhile.
    if (await closeUnlessWritten(attemptId)) return startAssessmentService(studentId, assessmentId, language, role);
    // Closed without questions it does not use up a try, and the student's list does not offer to resume it.
    throw err;
  }
}

/** Writes the questions of an attempt that has none, in the background where that is set up. */
async function prepareExam(
  input: { attemptId: number; assessmentId: number; language: string },
  attempt: AssessmentAttempt,
  rules: Awaited<ReturnType<typeof loadExamRules>>
): Promise<ExamStart> {
  const { attemptId, language } = input;
  const { studentId } = attempt;
  const openExam = async (examLanguage: string): Promise<ExamStart> => ({
    attemptId,
    ...(await buildExamSession(attempt, await loadAttemptQuestions(attemptId), rules)),
    status: "pending",
    language: examLanguage,
  });
  if (await takePreparedExam(input, studentId)) return openExam(language);

  // Checked before enqueueing or running generation, so that a missing key fails clearly
  // instead of leaving a "generating" attempt.
  await resolveExamKey(rules);

  if (useAsyncJobs()) {
    const queued = await enqueueAssessmentGeneration({ ...input, studentId });
    if (queued) return { attemptId, questions: [], status: "generating", language };
  }

  return openExam(await generateOnce(input));
}

// ─── Attempt Generation Status ───────────────────────────────────────────────

export async function getAssessmentGenerationStatusService(
  studentId: number,
  assessmentId: number,
  attemptId: number
) {
  const attempt = await db
    .select()
    .from(assessmentAttempts)
    .where(
      and(
        eq(assessmentAttempts.id, attemptId),
        eq(assessmentAttempts.studentId, studentId),
        eq(assessmentAttempts.assessmentId, assessmentId)
      )
    )
    .limit(1);

  if (!attempt[0]) throw new NotFoundError("Attempt");

  if (attempt[0].status === "abandoned") {
    return {
      attemptId,
      status: "failed",
      ...(isNotReadyCode(attempt[0].failureCode) && { message: NOT_READY_MESSAGE }),
      questions: [] as ReturnType<typeof sanitizeQuestion>[],
    };
  }

  const questions = await loadAttemptQuestions(attemptId);
  if (questions.length === 0) {
    return { attemptId, status: "generating", questions: [] as ReturnType<typeof sanitizeQuestion>[] };
  }

  return {
    attemptId,
    status: "ready",
    ...(await buildExamSession(attempt[0], questions, await loadExamRules(assessmentId))),
    language: attempt[0].language,
  };
}
