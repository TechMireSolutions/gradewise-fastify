/** The passages of one student's exam, as they are sent to people and to the AI that marks. */
import { asc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { generatedPassages, type PassageText } from "../../db/schema.js";

/** A question's `passage` is the position of the one it is about. */
export interface AttemptPassage extends PassageText {
  position: number;
}

/** Asks the database only when one of the questions is about a passage. */
export async function loadAttemptPassages(
  attemptId: number,
  questions: ReadonlyArray<{ passage?: number | null }>
): Promise<AttemptPassage[]> {
  if (questions.every(({ passage }) => passage == null)) return [];
  return db
    .select({ position: generatedPassages.position, title: generatedPassages.title, text: generatedPassages.text })
    .from(generatedPassages)
    .where(eq(generatedPassages.attemptId, attemptId))
    .orderBy(asc(generatedPassages.position));
}
