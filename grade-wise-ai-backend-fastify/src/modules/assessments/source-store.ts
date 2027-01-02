/** The stored sources of an assessment: one row for each link, and the text that exams are written from. */
import { and, eq, inArray, notInArray } from "drizzle-orm";
import { createHash } from "node:crypto";
import { db } from "../../db/index.js";
import { type AssessmentSource, type StoredSource, assessmentSources } from "../../db/schema.js";
import type { Transaction } from "../auth/user-accounts.js";
import { TtlPromiseCache } from "./preview-cache.js";
import type { SourceContent, SourceKind } from "./source-content.js";
import { type FailedLink, describeFailure } from "./source-failures.js";
import { type PartChoices, isUsed, toSourceContent } from "./source-parts.js";

const UNREAD = ["waiting", "reading"] as const;

/** Adds a row for each new link and removes those of links that are gone. The others keep what was read. */
export async function syncSources(trx: Transaction, assessmentId: number, links: readonly string[]): Promise<void> {
  const ofAssessment = eq(assessmentSources.assessmentId, assessmentId);
  await trx.delete(assessmentSources).where(links.length > 0 ? and(ofAssessment, notInArray(assessmentSources.url, [...links])) : ofAssessment);
  if (links.length > 0) {
    await trx.insert(assessmentSources).values(links.map((url) => ({ assessmentId, url }))).onConflictDoNothing();
  }
}

/** A copy of an assessment uses what was already read and paid for. */
export async function copySources(trx: Transaction, fromId: number, toId: number, links: readonly string[]): Promise<void> {
  const finished = await trx
    .select()
    .from(assessmentSources)
    .where(and(eq(assessmentSources.assessmentId, fromId), eq(assessmentSources.status, "ready")));
  if (finished.length > 0) {
    await trx.insert(assessmentSources).values(finished.map(({ id: _id, changedAt: _at, ...source }) => ({ ...source, assessmentId: toId })));
  }
  await syncSources(trx, toId, links);
}

/** Names the text that questions are written from, after the choices of the instructor. */
export function hashUsedText({ parts, pages }: StoredSource, choices: PartChoices): string {
  const used = parts.filter((part) => isUsed(part, choices)).map(({ page, text }) => [page, text]);
  return createHash("sha256").update(JSON.stringify([used, pages?.length ?? 0])).digest("hex");
}

/** Everything about the sources except their text, which can be a whole book. */
const DETAILS = {
  id: assessmentSources.id,
  url: assessmentSources.url,
  status: assessmentSources.status,
  kind: assessmentSources.kind,
  name: assessmentSources.name,
  progress: assessmentSources.progress,
  failure: assessmentSources.failure,
  minutes: assessmentSources.minutes,
  textHash: assessmentSources.textHash,
  changedAt: assessmentSources.changedAt,
};
export type SourceDetails = Pick<AssessmentSource, keyof typeof DETAILS>;

export const loadSourceDetails = (assessmentId: number): Promise<SourceDetails[]> =>
  db.select(DETAILS).from(assessmentSources).where(eq(assessmentSources.assessmentId, assessmentId)).orderBy(assessmentSources.id);

/** What the sources hold now. Exams that were prepared from something else are written again. */
export async function loadSourceVersions(assessmentId: number): Promise<string[]> {
  const sources = await loadSourceDetails(assessmentId);
  return sources.flatMap(({ status, textHash }) => (status === "ready" && textHash ? [textHash] : [])).sort();
}

export async function hasUnreadSources(assessmentId: number): Promise<boolean> {
  const isUnread = and(eq(assessmentSources.assessmentId, assessmentId), inArray(assessmentSources.status, [...UNREAD]));
  return (await db.$count(assessmentSources, isUnread)) > 0;
}

/** A whole class starts at once: they share one copy of the text. */
const texts = new TtlPromiseCache<SourceContent | null>({ ttlMs: 10 * 60_000, maxEntries: 20 });

async function loadText(id: number): Promise<SourceContent | null> {
  const [source] = await db.select().from(assessmentSources).where(eq(assessmentSources.id, id)).limit(1);
  if (!source?.content) return null;
  const { kind, name, url, content, choices } = source;
  return toSourceContent({ kind: (kind ?? "web_page") as SourceKind, name: name ?? url }, content, choices);
}

type StoredText = { content: SourceContent } | { failed: FailedLink };

/** By link: its text, or why there is none. Links that are missing were saved before sources were stored. */
export async function loadStoredSources(assessmentId: number): Promise<Map<string, StoredText>> {
  const sources = await loadSourceDetails(assessmentId);
  const entries = await Promise.all(
    sources.map(async ({ id, url, status, failure, textHash }): Promise<readonly [string, StoredText]> => {
      if (status !== "ready") {
        return [url, { failed: describeFailure(url, status === "failed" ? (failure ?? "") : "STILL_READING") }];
      }
      const content = await texts.getOrCreate(`${id}:${textHash}`, () => loadText(id));
      return [url, content ? { content } : { failed: describeFailure(url, "STILL_READING") }];
    })
  );
  return new Map(entries);
}
