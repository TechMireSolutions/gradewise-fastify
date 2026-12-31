import { Queue, UnrecoverableError, Worker, type Job } from "bullmq";
import { isRedisEnabled, pingRedis } from "../lib/redis.js";
import {
  abandonAttempt,
  generateQuestionsForAttempt,
  loadAttemptQuestions,
} from "../modules/student-assessments/generation.js";
import { NOTHING_TO_WRITE_FROM } from "../modules/assessments/question-writer.js";
import { AppError } from "../utils/errors.js";
import { getQueueConnection, wasAdded } from "./shared.js";

export const ASSESSMENT_GENERATION_QUEUE = "assessment-generation";

let queue: Queue | null = null;

export function getAssessmentQueue(): Queue | null {
  if (!isRedisEnabled()) return null;
  if (queue) return queue;

  const connection = getQueueConnection();
  if (!connection) return null;

  queue = new Queue(ASSESSMENT_GENERATION_QUEUE, { connection });
  return queue;
}

type AssessmentGenerationJob = {
  attemptId: number;
  assessmentId: number;
  studentId: number;
  language: string;
};

/** Returns false when the job could not be queued, so the caller generates directly. */
export async function enqueueAssessmentGeneration(
  data: AssessmentGenerationJob
): Promise<boolean> {
  const q = getAssessmentQueue();
  if (!q || !(await pingRedis())) return false;

  // One job per attempt: pressing Start again while questions are generating
  // must not queue a second paid run. Failed jobs are removed so the same
  // attempt can be queued again.
  const added = q.add("generate", data, {
    jobId: `attempt-${data.attemptId}`,
    attempts: 3,
    backoff: { type: "exponential", delay: 5000 },
    removeOnComplete: 100,
    removeOnFail: true,
  });

  return wasAdded(added, "generation");
}

export function startAssessmentWorker(): Worker | null {
  if (!isRedisEnabled()) return null;

  const connection = getQueueConnection();
  if (!connection) return null;

  const worker = new Worker<AssessmentGenerationJob>(
    ASSESSMENT_GENERATION_QUEUE,
    async (job: Job<AssessmentGenerationJob>) => {
      // A job added just as the API gave up waiting may already have been done.
      if ((await loadAttemptQuestions(job.data.attemptId)).length > 0) return;
      try {
        await generateQuestionsForAttempt(job.data);
      } catch (err) {
        // Trying again cannot help until the instructor fixes the assessment.
        if (err instanceof AppError && err.code === NOTHING_TO_WRITE_FROM) {
          throw new UnrecoverableError(NOTHING_TO_WRITE_FROM);
        }
        throw err;
      }
    },
    { connection, concurrency: 2 }
  );

  worker.on("failed", async (job, err) => {
    console.error(`[Worker] Job ${job?.id} failed:`, err.message);
    const maxAttempts = job?.opts?.attempts ?? 1;
    const isHopeless = err instanceof UnrecoverableError;
    if (job?.data?.attemptId && (isHopeless || job.attemptsMade >= maxAttempts)) {
      try {
        await abandonAttempt(job.data.attemptId, isHopeless ? err.message : undefined);
      } catch (dbErr) {
        console.error(
          `[Worker] Failed to mark attempt ${job.data.attemptId} as abandoned:`,
          dbErr
        );
      }
    }
  });

  return worker;
}
