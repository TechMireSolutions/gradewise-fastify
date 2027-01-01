import { and, eq, lt } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessmentDrafts } from "../../db/schema.js";
import { ConflictError } from "../../utils/errors.js";
import { getLimits } from "../config/site-settings.js";
import type { SaveDraftInput } from "./assessment-drafts.schema.js";

const DAY_MS = 24 * 60 * 60_000;

const stateColumns = { revision: assessmentDrafts.revision, updatedAt: assessmentDrafts.updatedAt };

/** The person's unfinished assessment, or null. Expired drafts of everyone are removed on the way. */
export async function getDraftService(ownerId: number) {
  const { draftDays } = await getLimits();
  await db.delete(assessmentDrafts).where(lt(assessmentDrafts.updatedAt, new Date(Date.now() - draftDays * DAY_MS)));
  const [draft] = await db
    .select({ content: assessmentDrafts.content, ...stateColumns })
    .from(assessmentDrafts)
    .where(eq(assessmentDrafts.ownerId, ownerId))
    .limit(1);
  return draft ?? null;
}

export async function saveDraftService(ownerId: number, { content, revision }: SaveDraftInput) {
  const updatedAt = new Date();
  if (revision !== null) {
    const [updated] = await db
      .update(assessmentDrafts)
      .set({ content, revision: revision + 1, updatedAt })
      .where(and(eq(assessmentDrafts.ownerId, ownerId), eq(assessmentDrafts.revision, revision)))
      .returning(stateColumns);
    if (updated) return updated;
  }
  // A new draft, or one deleted meanwhile. Never over a newer one.
  const [created] = await db
    .insert(assessmentDrafts)
    .values({ ownerId, content, updatedAt })
    .onConflictDoNothing()
    .returning(stateColumns);
  if (!created) throw new ConflictError("This draft was changed somewhere else.");
  return created;
}

export async function deleteDraftService(ownerId: number): Promise<void> {
  await db.delete(assessmentDrafts).where(eq(assessmentDrafts.ownerId, ownerId));
}
