import { Queue, Worker } from "bullmq";
import { isRedisEnabled } from "../lib/redis.js";
import {
  findExamsToPrepare,
  prepareExamFor,
  removeUnusedPreparedExams,
  type PreparationJob,
} from "../modules/student-assessments/prepared-exams.js";
import { getQueueConnection } from "./shared.js";

/** Its own queue, so that students who have pressed Start never wait behind it. */
const PREPARATION_QUEUE = "exam-preparation";
const SWEEP = "sweep";
const SWEEP_EVERY_MS = 5 * 60 * 1000;

/** Looks for exams that open soon and writes them. Failed ones are found again by the next look. */
export function startPreparationWorker(): { close: () => Promise<void> } | null {
  const connection = isRedisEnabled() ? getQueueConnection() : null;
  if (!connection) return null;

  const queue = new Queue<PreparationJob | null>(PREPARATION_QUEUE, { connection });
  const worker = new Worker<PreparationJob | null>(
    PREPARATION_QUEUE,
    async (job) => {
      if (job.data?.studentId) return prepareExamFor(job.data);
      await removeUnusedPreparedExams();
      const wanted = await findExamsToPrepare();
      await queue.addBulk(
        wanted.map((data) => ({
          name: "prepare",
          data,
          // One job per student: those still waiting are not added again.
          opts: { jobId: `prepare-${data.assessmentId}-${data.studentId}`, removeOnComplete: true, removeOnFail: true },
        }))
      );
    },
    { connection, concurrency: 3 }
  );
  worker.on("failed", (job, err) => {
    console.error(`[Worker] Exam preparation ${job?.id} failed:`, err.message);
  });

  queue
    .upsertJobScheduler(SWEEP, { every: SWEEP_EVERY_MS }, { name: SWEEP, opts: { removeOnComplete: true, removeOnFail: true } })
    .catch((err: Error) => console.error("[Worker] Could not schedule exam preparation:", err.message));

  return {
    close: async () => {
      await worker.close();
      await queue.close();
    },
  };
}
