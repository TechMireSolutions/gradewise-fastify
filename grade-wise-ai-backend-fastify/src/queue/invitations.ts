import { DelayedError, Queue, Worker } from "bullmq";
import { inviteDailyLimit, isAsyncJobsRequested } from "../config/env.js";
import { getRedis, isRedisEnabled, pingRedis } from "../lib/redis.js";
import { sendInvitation } from "../modules/student-import/invitations.service.js";
import { errorMessage } from "../utils/errors.js";
import { getQueueConnection, wasAdded } from "./shared.js";

const INVITATION_QUEUE = "student-invitations";
const COUNTER_TTL_SECONDS = 2 * 24 * 60 * 60;

/** Only the id is queued. The link is made when the email is sent, so it is never stored in Redis. */
type InvitationJob = { studentId: number };

let queue: Queue<InvitationJob> | null = null;

function getInvitationQueue(): Queue<InvitationJob> | null {
  if (queue) return queue;
  const connection = isRedisEnabled() ? getQueueConnection() : null;
  if (!connection) return null;
  queue = new Queue<InvitationJob>(INVITATION_QUEUE, { connection });
  return queue;
}

// ─── Daily limit ──────────────────────────────────────────────────────────────

/** Used only without Redis, when this process sends every invitation itself. */
const localCounter = { day: "", sent: 0 };

const today = () => new Date().toISOString().slice(0, 10);
const counterKey = () => `invitations-sent:${today()}`;

function startOfTomorrow(): number {
  const date = new Date();
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
}

/**
 * Counts one more invitation for today, or returns false when today's are used
 * up. The mail account has a daily allowance that password resets need as well.
 */
async function reserveInvitation(): Promise<boolean> {
  const redis = getRedis();
  if (redis) {
    const key = counterKey();
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, COUNTER_TTL_SECONDS);
    return count <= inviteDailyLimit();
  }
  if (localCounter.day !== today()) Object.assign(localCounter, { day: today(), sent: 0 });
  localCounter.sent += 1;
  return localCounter.sent <= inviteDailyLimit();
}

/** How many of the queued invitations will not go out today. */
async function countInvitationsForLater(invitations: Queue<InvitationJob>): Promise<number> {
  try {
    const [sent, waiting] = await Promise.all([
      getRedis()?.get(counterKey()),
      invitations.getJobCountByTypes("waiting", "active", "delayed", "prioritized"),
    ]);
    const leftToday = Math.max(0, inviteDailyLimit() - Number(sent ?? 0));
    return Math.max(0, waiting - leftToday);
  } catch {
    return 0;
  }
}

// ─── Sending ──────────────────────────────────────────────────────────────────

async function sendWithoutQueue(studentIds: number[]): Promise<void> {
  for (const studentId of studentIds) {
    try {
      // Those left over keep showing "waiting", so the instructor can send them again.
      if (!(await reserveInvitation())) return;
      await sendInvitation(studentId);
    } catch (err) {
      console.error(`[Invitations] Could not email student ${studentId}:`, errorMessage(err));
    }
  }
}

/** Starts sending in the background. Returns how many will have to wait for another day. */
export async function queueInvitations(studentIds: number[]): Promise<{ later: number }> {
  if (studentIds.length === 0) return { later: 0 };

  const invitations = isAsyncJobsRequested() ? getInvitationQueue() : null;
  if (invitations && (await pingRedis())) {
    const jobs = studentIds.map((studentId) => ({
      name: "invite",
      data: { studentId },
      opts: {
        // A second request while the first is waiting must not send two emails.
        jobId: `invite-${studentId}`,
        attempts: 5,
        backoff: { type: "exponential", delay: 30_000 },
        removeOnComplete: true,
        removeOnFail: true,
      },
    }));
    if (await wasAdded(invitations.addBulk(jobs), "invitations")) {
      return { later: Math.min(studentIds.length, await countInvitationsForLater(invitations)) };
    }
  }

  const later = Math.max(0, studentIds.length - inviteDailyLimit());
  void sendWithoutQueue(studentIds);
  return { later };
}

export function startInvitationWorker(): Worker<InvitationJob> | null {
  const connection = isRedisEnabled() ? getQueueConnection() : null;
  if (!connection) return null;

  const worker = new Worker<InvitationJob>(
    INVITATION_QUEUE,
    async (job, token) => {
      if (!(await reserveInvitation())) {
        await job.moveToDelayed(startOfTomorrow(), token);
        throw new DelayedError();
      }
      await sendInvitation(job.data.studentId);
    },
    // One a second at most: mail services refuse sudden bursts.
    { connection, concurrency: 1, limiter: { max: 1, duration: 1_000 } }
  );

  worker.on("failed", (job, err) => {
    console.error(`[Worker] Invitation ${job?.id} failed:`, err.message);
  });
  return worker;
}
