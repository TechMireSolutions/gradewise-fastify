/** Reads the sources of assessments after they are saved, so that no student waits for it. */
import { Queue, Worker } from "bullmq";
import { isAsyncJobsRequested } from "../config/env.js";
import { isRedisEnabled } from "../lib/redis.js";
import { findUnreadSources, readSource } from "../modules/assessments/source-reading.service.js";
import { runWithConcurrency } from "../utils/concurrency.js";
import { errorMessage } from "../utils/errors.js";
import { getQueueConnection, wasAdded } from "./shared.js";

const READING_QUEUE = "source-reading";
/** Recordings take minutes and fill the disk, so they wait for each other and never for a web page. */
const RECORDING_QUEUE = "source-recordings";
const SWEEP = "sweep";
const SWEEP_EVERY_MS = 5 * 60_000;
const TRIES = 3;

/** Without a source, it looks for all that are still unread. */
type ReadingJob = { sourceId?: number; readCount?: number };
type UnreadSource = Awaited<ReturnType<typeof findUnreadSources>>[number];

const queues = new Map<string, Queue<ReadingJob>>();

function getQueue(name: string): Queue<ReadingJob> | null {
  const connection = isRedisEnabled() ? getQueueConnection() : null;
  if (!connection) return null;
  const queue = queues.get(name) ?? new Queue<ReadingJob>(name, { connection });
  queues.set(name, queue);
  return queue;
}

/** One job for each reading: what is waiting or running already is not added again. */
const toJob = ({ id, readCount }: Pick<UnreadSource, "id" | "readCount">) => ({
  name: "read",
  data: { sourceId: id, readCount },
  opts: {
    jobId: `source-${id}-${readCount}`,
    attempts: TRIES,
    backoff: { type: "exponential", delay: 60_000 },
    removeOnComplete: true,
    removeOnFail: true,
  },
});

async function addJobs(sources: readonly UnreadSource[]): Promise<void> {
  const byQueue = Map.groupBy(sources, ({ kind }) => (kind === "recording" ? RECORDING_QUEUE : READING_QUEUE));
  for (const [name, waiting] of byQueue) await getQueue(name)?.addBulk(waiting.map(toJob));
}

const readingHere = new Set<number>();

/** Without a worker, which is how the app runs on a developer's computer. */
async function readHere(sources: readonly UnreadSource[]): Promise<void> {
  const fresh = sources.filter(({ id }) => !readingHere.has(id));
  for (const { id } of fresh) readingHere.add(id);
  await runWithConcurrency(fresh, 1, async ({ id }) => {
    try {
      await readSource(id, { mayReadRecordings: true, isLastTry: true });
    } finally {
      readingHere.delete(id);
    }
  });
}

/** Begins to read what is new. Returns at once, and never fails: the worker looks for forgotten sources. */
export async function startReadingSources(assessmentId: number): Promise<void> {
  try {
    const sources = await findUnreadSources(assessmentId);
    if (sources.length === 0) return;
    // What cannot be queued now is found by the worker's next look.
    if (isAsyncJobsRequested() && isRedisEnabled()) await wasAdded(addJobs(sources), "sources");
    else readHere(sources).catch((err: unknown) => console.error("[Sources] Reading failed:", errorMessage(err)));
  } catch (err) {
    console.error(`[Sources] The sources of assessment ${assessmentId} could not be queued:`, errorMessage(err));
  }
}

export function startSourceWorkers(): { close: () => Promise<void> } | null {
  const connection = isRedisEnabled() ? getQueueConnection() : null;
  const queue = getQueue(READING_QUEUE);
  if (!connection || !queue) return null;

  const startWorker = (name: string, concurrency: number) => {
    const mayReadRecordings = name === RECORDING_QUEUE;
    const worker = new Worker<ReadingJob>(
      name,
      async (job) => {
        const { sourceId: id, readCount = 0 } = job.data;
        if (id === undefined) return addJobs(await findUnreadSources());
        const isLastTry = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
        const result = await readSource(id, { mayReadRecordings, isLastTry });
        if (result === "later") await addJobs([{ id, readCount, kind: "recording" }]);
      },
      { connection, concurrency }
    );
    worker.on("failed", (job, err) => console.error(`[Worker] Source ${job?.data.sourceId ?? "sweep"} failed:`, err.message));
    return worker;
  };
  const workers = [startWorker(READING_QUEUE, 3), startWorker(RECORDING_QUEUE, 1)];

  queue
    .upsertJobScheduler(SWEEP, { every: SWEEP_EVERY_MS }, { name: SWEEP, data: {}, opts: { removeOnComplete: true, removeOnFail: true } })
    .catch((err: Error) => console.error("[Worker] Could not schedule the search for unread sources:", err.message));

  return {
    close: async () => {
      await Promise.all(workers.map((worker) => worker.close()));
      await Promise.all([...queues.values()].map((open) => open.close()));
    },
  };
}
