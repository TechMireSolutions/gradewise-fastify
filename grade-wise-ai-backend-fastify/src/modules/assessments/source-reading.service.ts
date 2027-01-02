/** Reads, cleans and stores one source of an assessment. Runs in the background after saving. */
import { and, eq, inArray, ne, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { type AssessmentSource, assessmentSources, assessments } from "../../db/schema.js";
import { AppError, errorMessage } from "../../utils/errors.js";
import { isInstituteKeyProblem, resolveAssessmentAiKey } from "../config/assessment-ai-key.js";
import { checkParts } from "./source-check.js";
import type { SourceContent } from "./source-content.js";
import { describeFailure, failureCode } from "./source-failures.js";
import { openSourceLink } from "./source-links.js";
import { keepChoices, toParts } from "./source-parts.js";
import { hashUsedText } from "./source-store.js";
import { MAX_RECORDING } from "./readers/recording-source.js";
import { readRecording } from "./readers/recording.js";

/** `later`: it is a recording, for which this queue is too short. */
export type ReadingResult = "done" | "later";

interface ReadingOptions {
  mayReadRecordings: boolean;
  /** Otherwise a failure that may pass is thrown, for another try. */
  isLastTry: boolean;
}

/** Three tries in each of the two queues, and a few restarts of the worker. */
const MAX_TRIES = 8;

/** Saves only while it is still wanted: the instructor may have removed the link or had it read again. */
const save = (source: AssessmentSource, values: Partial<AssessmentSource>) =>
  db
    .update(assessmentSources)
    .set({ ...values, changedAt: new Date() })
    .where(
      and(
        eq(assessmentSources.id, source.id),
        eq(assessmentSources.readCount, source.readCount),
        eq(assessmentSources.status, "reading")
      )
    )
    .returning({ id: assessmentSources.id });

/** The minutes that the platform's key may still listen to for this assessment. */
async function findMinutesLeft({ id, assessmentId }: AssessmentSource): Promise<number> {
  const [used] = await db
    .select({ minutes: sql<string>`coalesce(sum(${assessmentSources.minutes}), 0)` })
    .from(assessmentSources)
    .where(and(eq(assessmentSources.assessmentId, assessmentId), ne(assessmentSources.id, id)));
  return MAX_RECORDING.minutes - Number(used?.minutes ?? 0);
}

async function readContent(
  source: AssessmentSource,
  mayReadRecordings: boolean
): Promise<{ content: SourceContent; minutes?: number; ephemeralProvider: Awaited<ReturnType<typeof resolveAssessmentAiKey>> } | null> {
  const opened = await openSourceLink(source.url);
  if (opened.type === "recording") {
    await save(source, { kind: "recording", name: opened.recording.name });
    if (!mayReadRecordings) return null;
  }
  const [assessment] = await db.select().from(assessments).where(eq(assessments.id, source.assessmentId)).limit(1);
  if (!assessment) return null;
  const ephemeralProvider = await resolveAssessmentAiKey(assessment).catch((err: unknown) => {
    throw isInstituteKeyProblem(err) ? new AppError("KEY_PROBLEM", "The institute's AI key does not work.", 422) : err;
  });
  const onProgress = (share: number) => {
    // The AI check still follows.
    save(source, { progress: Math.floor(share * 95) }).catch((err: unknown) => console.warn("[Sources] Progress was not saved:", errorMessage(err)));
  };
  if (opened.type === "file") {
    return { content: await opened.read({ askAi: true, isBackground: true, ephemeralProvider, onProgress }), ephemeralProvider };
  }
  const maxMinutes = ephemeralProvider ? MAX_RECORDING.minutes : await findMinutesLeft(source);
  const { content, minutes } = await readRecording(opened.recording, { ephemeralProvider, maxMinutes, readCount: source.readCount, onProgress });
  return { content, minutes, ephemeralProvider };
}

export async function readSource(sourceId: number, { mayReadRecordings, isLastTry }: ReadingOptions): Promise<ReadingResult> {
  const [source] = await db
    .update(assessmentSources)
    .set({ status: "reading", progress: 0, failure: null, tries: sql`${assessmentSources.tries} + 1`, changedAt: new Date() })
    .where(and(eq(assessmentSources.id, sourceId), inArray(assessmentSources.status, ["waiting", "reading"])))
    .returning();
  if (!source) return "done";
  if (source.tries > MAX_TRIES) {
    console.error(`[Sources] Source ${source.id} was begun ${MAX_TRIES} times and never finished.`);
    await save(source, { status: "failed", failure: "FILE_UNREADABLE" });
    return "done";
  }

  try {
    const found = await readContent(source, mayReadRecordings);
    if (!found) return mayReadRecordings ? "done" : "later";
    const { content, minutes, ephemeralProvider } = found;
    const { parts, isDoubtful } = await checkParts(content.name, toParts(content), ephemeralProvider);
    const stored = {
      parts,
      ...(content.type === "pages" && { pages: content.pages, unreadPages: content.unreadPages, unreadReason: content.unreadReason }),
      ...(isDoubtful && { isDoubtful }),
    };
    const choices = keepChoices(source.content?.parts ?? [], source.choices, parts);
    const [saved] = await save(source, {
      status: "ready",
      progress: 100,
      kind: content.kind,
      name: content.name,
      minutes: minutes ?? null,
      content: stored,
      choices,
      textHash: hashUsedText(stored, choices),
    });
    // Previews and prepared exams were written without this source.
    if (saved) await db.update(assessments).set({ updatedAt: new Date() }).where(eq(assessments.id, source.assessmentId));
  } catch (err) {
    const failure = failureCode(source.url, err);
    console.error(`[Sources] Source ${source.id} could not be read (${failure}):`, errorMessage(err));
    const mayPass = describeFailure(source.url, failure).isTemporary;
    if (mayPass && !isLastTry) {
      await save(source, { status: "waiting" });
      throw err;
    }
    await save(source, { status: "failed", failure });
  }
  return "done";
}

/** Sources that nothing reads yet, or whose reading was interrupted. */
export const findUnreadSources = (assessmentId?: number): Promise<Array<{ id: number; readCount: number; kind: string | null }>> =>
  db
    .select({ id: assessmentSources.id, readCount: assessmentSources.readCount, kind: assessmentSources.kind })
    .from(assessmentSources)
    .where(
      and(
        inArray(assessmentSources.status, ["waiting", "reading"]),
        assessmentId === undefined ? undefined : eq(assessmentSources.assessmentId, assessmentId)
      )
    );
