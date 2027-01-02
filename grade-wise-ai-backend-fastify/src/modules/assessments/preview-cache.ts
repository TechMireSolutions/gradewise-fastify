/**
 * Keeps generated preview papers for a short time so that reopening the
 * preview, switching tabs, or opening the physical paper editor does not pay
 * for a whole new paper of AI calls. A request that arrives while the same
 * paper is still being generated waits for that run instead of starting a
 * second one.
 */

import type { BlockSettings } from "../../db/schema.js";

interface TtlPromiseCacheOptions {
  ttlMs: number;
  maxEntries: number;
  now?: () => number;
}

interface Entry<T> {
  promise: Promise<T>;
  /** Set once the promise resolves; pending entries never expire. */
  expiresAt: number | null;
}

export class TtlPromiseCache<T> {
  private readonly entries = new Map<string, Entry<T>>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;

  constructor(options: TtlPromiseCacheOptions) {
    this.ttlMs = options.ttlMs;
    this.maxEntries = options.maxEntries;
    this.now = options.now ?? Date.now;
  }

  /** Returns the cached or in-flight value for `key`, or runs `create` once. Failures are not kept. */
  getOrCreate(
    key: string,
    create: () => Promise<T>,
    isWorthKeeping: (value: T) => boolean = () => true
  ): Promise<T> {
    const existing = this.find(key);
    if (existing) return existing.promise;
    this.entries.delete(key);
    this.evictIfFull();

    const entry: Entry<T> = { promise: create(), expiresAt: null };
    this.entries.set(key, entry);
    const drop = () => {
      if (this.entries.get(key) === entry) this.entries.delete(key);
    };
    entry.promise.then(
      (value) => {
        if (isWorthKeeping(value)) entry.expiresAt = this.now() + this.ttlMs;
        else drop();
      },
      drop
    );
    return entry.promise;
  }

  /** Replaces the value for `key`. */
  set(key: string, value: T): void {
    this.entries.delete(key);
    void this.getOrCreate(key, async () => value);
  }

  delete(key: string): void {
    this.entries.delete(key);
  }

  /** Whether there is a cached or in-flight value for `key`. */
  has(key: string): boolean {
    return this.find(key) !== undefined;
  }

  private find(key: string): Entry<T> | undefined {
    const entry = this.entries.get(key);
    return entry && (entry.expiresAt === null || entry.expiresAt > this.now()) ? entry : undefined;
  }

  get size(): number {
    return this.entries.size;
  }

  clear(): void {
    this.entries.clear();
  }

  private evictIfFull(): void {
    const now = this.now();
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt !== null && entry.expiresAt <= now) this.entries.delete(key);
    }
    // Map keeps insertion order, so the first key is the oldest.
    while (this.entries.size >= this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}

/**
 * Cache key for one assessment's preview in one language. It changes whenever
 * the assessment is edited (updatedAt) or its question blocks change.
 */
export function buildPreviewCacheKey(
  assessment: { id: number; updatedAt: Date | string | null },
  language: string,
  blocks: ReadonlyArray<{
    id?: number | null;
    questionType: string;
    questionCount: number;
    numOptions?: number | null;
    leftCount?: number | null;
    rightCount?: number | null;
    thinkingLevel?: string | null;
    settings?: BlockSettings | null;
  }>
): string {
  const updated = assessment.updatedAt ? new Date(assessment.updatedAt).getTime() : 0;
  const blockSig = blocks
    .map((b) => [b.id ?? "", b.questionType, b.questionCount, b.numOptions ?? "", b.leftCount ?? "", b.rightCount ?? "", b.thinkingLevel ?? "", JSON.stringify(b.settings ?? "")].join(":"))
    .join("|");
  return `${assessment.id}#${language.toLowerCase()}#${updated}#${blockSig}`;
}
