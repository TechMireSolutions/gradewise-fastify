/**
 * Answers of the AI about content that many exams share. They are kept in memory and in Redis, so that
 * the API, the worker and a restarted app do not pay for the same one again.
 */
import { createHash } from "node:crypto";
import { readStoredJson, storeJson } from "../../utils/stored-json.js";
import { TtlPromiseCache } from "./preview-cache.js";

const ANSWER_TTL_MS = 30 * 24 * 60 * 60_000;
const RETRY_AFTER_MS = 10 * 60_000;

export const hashText = (text: string): string => createHash("sha256").update(text).digest("hex");

export class KeptAnswers<T> {
  private readonly answers: TtlPromiseCache<T | null>;
  /** What just failed. Exams go on without it instead of paying for another try each time. */
  private readonly failures: TtlPromiseCache<null>;

  constructor(
    private readonly name: string,
    /** Reads a stored answer. Null when it is unusable. */
    private readonly read: (stored: unknown) => T | null,
    maxEntries: number
  ) {
    this.answers = new TtlPromiseCache({ ttlMs: ANSWER_TTL_MS, maxEntries });
    this.failures = new TtlPromiseCache({ ttlMs: RETRY_AFTER_MS, maxEntries });
  }

  /** The kept answer, or what `ask` returns: it runs once, also when many students start together. Null when it failed. */
  async getOrAsk(hash: string, ask: () => Promise<T | null>): Promise<T | null> {
    if (this.failures.has(hash)) return null;
    return this.answers.getOrCreate(
      hash,
      async () => {
        const key = `${this.name}:${hash}`;
        const stored = this.read(await readStoredJson(key));
        if (stored !== null) return stored;
        const answer = await ask();
        if (answer === null) this.failures.set(hash, null);
        else await storeJson(key, answer, ANSWER_TTL_MS);
        return answer;
      },
      (answer) => answer !== null
    );
  }
}
