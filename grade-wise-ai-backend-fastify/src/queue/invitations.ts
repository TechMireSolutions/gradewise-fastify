import { DelayedError, Queue, Worker } from "bullmq";
import { isAsyncJobsRequested } from "../config/env.js";
import { getRedis, isRedisEnabled, pingRedis } from "../lib/redis.js";
import { getLimits } from "../modules/config/site-settings.js";
import { sendStaffInvitation } from "../modules/institutes/staff-invitation-email.service.js";
import { sendInvitation } from "../modules/student-import/invitations.service.js";
import { errorMessage } from "../utils/errors.js";
import { getQueueConnection, wasAdded } from "./shared.js";

const INVITATION_QUEUE = "student-invitations";
const COUNTER_TTL_SECONDS = 2 * 24 * 60 * 60;

/** Only the id is queued. The link is made when the email is sent, so it is never stored in Redis. */
type InvitationJob = { studentId: number } | { staffInvitationId: number };

const deliver = (job: InvitationJob): Promise<void> =>
  "studentId" in job ? sendInvitation(job.studentId) : sendStaffInvitation(job.staffInvitationId);

const jobIdOf = (job: InvitationJob): string =>
  "studentId" in job ? `invite-${job.studentId}` : `invite-staff-${job.staffInvitationId}`;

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
  const { invitationsPerDay } = await getLimits();
  const redis = getRedis();
  if (redis) {
    const key = counterKey();
    const count = await redis.incr(key);
    if (count === 1) await redis.expire(key, COUNTER_TTL_SECONDS);
    return count <= invitationsPerDay;
  }
  if (localCounter.day !== today()) Object.assign(localCounter, { day: today(), sent: 0 });
  localCounter.sent += 1;
  return localCounter.sent <= invitationsPerDay;
}

/** How many of the queued invitations will not go out today. */
async function countInvitationsForLater(invitations: Queue<InvitationJob>): Promise<number> {
  try {
    const [sent, waiting] = await Promise.all([
      getRedis()?.get(counterKey()),
      invitations.getJobCountByTypes("waiting", "active", "delayed", "prioritized"),
    ]);
    const { invitationsPerDay } = await getLimits();
    const leftToday = Math.max(0, invitationsPerDay - Number(sent ?? 0));
    return Math.max(0, waiting - leftToday);
  } catch {
    return 0;
  }
}

// ─── Sending ──────────────────────────────────────────────────────────────────

async function sendWithoutQueue(jobs: InvitationJob[]): Promise<void> {
  for (const job of jobs) {
    try {
      // Those left over keep showing "waiting", so they can be sent again.
      if (!(await reserveInvitation())) return;
      await deliver(job);
    } catch (err) {
      console.error(`[Invitations] Could not send ${jobIdOf(job)}:`, errorMessage(err));
    }
  }
}

/** Starts sending in the background. Returns how many will have to wait for another day. */
export const queueInvitations = (studentIds: number[]): Promise<{ later: number }> =>
  queueAll(studentIds.map((studentId) => ({ studentId })));

/** The same for one member of staff. It counts for the same daily limit. */
export const queueStaffInvitation = (staffInvitationId: number): Promise<{ later: number }> =>
  queueAll([{ staffInvitationId }]);

async function queueAll(recipients: InvitationJob[]): Promise<{ later: number }> {
  if (recipients.length === 0) return { later: 0 };

  const invitations = isAsyncJobsRequested() ? getInvitationQueue() : null;
  if (invitations && (await pingRedis())) {
    const jobs = recipients.map((data) => ({
      name: "invite",
      data,
      opts: {
        // A second request while the first is waiting must not send two emails.
        jobId: jobIdOf(data),
        attempts: 5,
        backoff: { type: "exponential", delay: 30_000 },
        removeOnComplete: true,
        removeOnFail: true,
      },
    }));
    if (await wasAdded(invitations.addBulk(jobs), "invitations")) {
      return { later: Math.min(recipients.length, await countInvitationsForLater(invitations)) };
    }
  }

  const { invitationsPerDay } = await getLimits();
  const later = Math.max(0, recipients.length - invitationsPerDay);
  void sendWithoutQueue(recipients);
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
      await deliver(job.data);
    },
    // One a second at most: mail services refuse sudden bursts.
    { connection, concurrency: 1, limiter: { max: 1, duration: 1_000 } }
  );

  worker.on("failed", (job, err) => {
    console.error(`[Worker] Invitation ${job?.id} failed:`, err.message);
  });
  return worker;
}
