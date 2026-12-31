import { errorMessage } from "../utils/errors.js";

/** BullMQ waits forever for a lost connection, so stop waiting after this long. */
const ENQUEUE_TIMEOUT_MS = 5_000;

export function getQueueConnection() {
  const url = process.env["REDIS_URL"];
  return url ? { url } : null;
}

/** Whether the jobs were stored in time. */
export async function wasAdded(adding: Promise<unknown>, what: string): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("Timed out adding the job")), ENQUEUE_TIMEOUT_MS);
  });
  try {
    await Promise.race([adding, timeout]);
    return true;
  } catch (err) {
    console.error(`[Queue] Could not queue ${what}:`, errorMessage(err));
    return false;
  } finally {
    clearTimeout(timer);
  }
}
