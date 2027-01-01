/** Saves the passages of an assessment and prepares them for the API. */
import { and, asc, eq, gte } from "drizzle-orm";
import { db } from "../../db/index.js";
import { type NewPassage, type Passage, passages } from "../../db/schema.js";
import type { Transaction } from "../auth/user-accounts.js";

type PassageValues = Omit<NewPassage, "assessmentId" | "position">;

export const loadPassages = (assessmentId: number, executor: Pick<typeof db, "select"> = db): Promise<Passage[]> =>
  executor.select().from(passages).where(eq(passages.assessmentId, assessmentId)).orderBy(asc(passages.position));

/** Keeps only what belongs to the source, so that a text pasted earlier does not stay behind unseen. */
export const toPassageRows = (values: readonly PassageValues[], assessmentId: number): NewPassage[] =>
  values.map(({ source, title, text, instructions, pageFrom, pageTo, length }, position) => {
    const isPasted = source === "pasted";
    return {
      assessmentId,
      position,
      source,
      title: title ?? null,
      text: isPasted ? (text ?? null) : null,
      instructions: source === "ai" ? (instructions ?? null) : null,
      pageFrom: isPasted ? null : (pageFrom ?? null),
      pageTo: isPasted ? null : (pageTo ?? null),
      length: isPasted ? null : (length ?? null),
    };
  });

/**
 * Saves the passages, then runs `saveBlocks`. Blocks refer to passages, so new ones must exist before
 * them, and removed ones can go only when no block needs them any more.
 */
export async function savePassages(
  trx: Transaction,
  assessmentId: number,
  values: readonly PassageValues[],
  saveBlocks: () => Promise<void>
): Promise<void> {
  for (const row of toPassageRows(values, assessmentId)) {
    await trx.insert(passages).values(row).onConflictDoUpdate({ target: [passages.assessmentId, passages.position], set: row });
  }
  await saveBlocks();
  await trx.delete(passages).where(and(eq(passages.assessmentId, assessmentId), gte(passages.position, values.length)));
}

export const mapPassage = ({ source, title, text, instructions, pageFrom, pageTo, length }: Passage) => ({
  source,
  title,
  text,
  instructions,
  page_from: pageFrom,
  page_to: pageTo,
  length,
});
