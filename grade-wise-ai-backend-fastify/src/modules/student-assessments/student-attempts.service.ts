import { db } from "../../db/index.js";
import {
  type GeneratedQuestion,
  enrollments,
  assessmentAttempts,
  assessments,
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
  NOT_READY_MESSAGE,
} from "./generation.js";
import { NOTHING_TO_WRITE_FROM } from "../assessments/question-writer.js";
import {
  computeTotalDurationSeconds,
  resolveEffectiveStartTime,
  computeRemainingSeconds,
  isAttemptExpired,
} from "./attempt-timing.js";
import { getInstructorEphemeralProvider } from "../config/byok.service.js";

const useAsyncJobs = () =>
  isAsyncJobsRequested() && isRedisEnabled();

/** Questions plus the authoritative timing the client needs to run the exam. */
function buildExamSession(startedAt: Date, questions: GeneratedQuestion[]) {
  const durationSeconds = computeTotalDurationSeconds(questions);
  const effectiveStart = resolveEffectiveStartTime(startedAt, questions);
  return {
    questions: questions.map(sanitizeQuestion),
    durationSeconds,
    duration: Math.max(1, Math.ceil(durationSeconds / 60)),
    remainingSeconds: computeRemainingSeconds(effectiveStart, durationSeconds),
  };
}

export function isExamExpired(startedAt: Date, questions: GeneratedQuestion[]): boolean {
  return isAttemptExpired(
    resolveEffectiveStartTime(startedAt, questions),
    computeTotalDurationSeconds(questions)
  );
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
) {
  // Serialize concurrent starts for the same enrollment: locking the
  // enrollment row guarantees only one pending attempt can be created.
  const attempt = await db.transaction(async (trx) => {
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

    if (pending) return pending;

    const [assessment] = await trx
      .select({ id: assessments.id, maxAttempts: assessments.maxAttempts })
      .from(assessments)
      .where(eq(assessments.id, assessmentId))
      .limit(1);
    if (!assessment) throw new NotFoundError("Assessment");

    const maxAttempts = assessment.maxAttempts ?? 1;
    const [usage] = await trx
      .select({ count: sql<number>`count(*)::int` })
      .from(assessmentAttempts)
      .where(
        and(
          eq(assessmentAttempts.assessmentId, assessmentId),
          eq(assessmentAttempts.studentId, studentId),
          sql`(${assessmentAttempts.status} <> 'abandoned' OR EXISTS (SELECT 1 FROM generated_questions gq WHERE gq.attempt_id = ${assessmentAttempts.id}))`
        )
      );
    if ((usage?.count ?? 0) >= maxAttempts) {
      throw new ForbiddenError(
        `You have reached the maximum number of attempts (${maxAttempts}) for this assessment.`
      );
    }

    // startedAt is set here rather than by the database default so exam
    // deadlines do not depend on the database session timezone.
    const [created] = await trx
      .insert(assessmentAttempts)
      .values({ assessmentId, studentId, language, status: "pending", startedAt: new Date(), isStaff: hasRole(role, "instructor") })
      .returning();

    if (!created) throw new AppError("CREATE_FAILED", "Failed to start assessment", 500);
    return created;
  });
  const attemptId = attempt.id;

  const existingQuestions = await loadAttemptQuestions(attemptId);
  if (existingQuestions.length > 0) {
    if (isExamExpired(attempt.startedAt, existingQuestions)) {
      await abandonAttempt(attemptId);
      throw new AppError(
        "ATTEMPT_EXPIRED",
        "The time limit for this attempt has passed, so it has been closed.",
        400
      );
    }
    return {
      attemptId,
      ...buildExamSession(attempt.startedAt, existingQuestions),
      status: "pending",
      language: attempt.language,
    };
  }

  // Enforce instructor BYOK policy before enqueueing/running generation so a
  // missing required key fails clearly instead of leaving a "generating" attempt.
  const [assessmentOwner] = await db
    .select({ instructorId: assessments.instructorId })
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);
  if (assessmentOwner) {
    await getInstructorEphemeralProvider(assessmentOwner.instructorId);
  }

  if (useAsyncJobs()) {
    const queued = await enqueueAssessmentGeneration({
      attemptId,
      assessmentId,
      studentId,
      language,
    });

    if (queued) {
      return {
        attemptId,
        questions: [],
        status: "generating",
        language,
      };
    }
  }

  const examLanguage = await generateOnce({ attemptId, assessmentId, language });

  return {
    attemptId,
    ...buildExamSession(attempt.startedAt, await loadAttemptQuestions(attemptId)),
    status: "pending",
    language: examLanguage,
  };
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
      ...(attempt[0].failureCode === NOTHING_TO_WRITE_FROM && { message: NOT_READY_MESSAGE }),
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
    ...buildExamSession(attempt[0].startedAt, questions),
    language: attempt[0].language,
  };
}
