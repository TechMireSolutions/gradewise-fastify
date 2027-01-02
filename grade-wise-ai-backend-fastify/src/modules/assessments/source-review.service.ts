/** Shows an instructor what was read from the links, and lets them decide about its parts. */
import { and, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { type AssessmentSource, assessmentSources, assessments } from "../../db/schema.js";
import { startReadingSources } from "../../queue/source-reading.js";
import { ConflictError, NotFoundError } from "../../utils/errors.js";
import type { Requester } from "../institutes/institute-access.js";
import { loadAssessmentForWriting } from "./assessments-common.js";
import { describeFailure } from "./source-failures.js";
import { isUsed } from "./source-parts.js";
import { type SourceDetails, hashUsedText, loadSourceDetails } from "./source-store.js";

/** A source that has shown no sign of life for this long may be started again. */
const STUCK_MS = 20 * 60_000;
const PARTS_PER_PAGE = 50;

const isStuck = ({ status, changedAt }: Pick<AssessmentSource, "status" | "changedAt">): boolean =>
  (status === "waiting" || status === "reading") && Date.now() - changedAt.getTime() > STUCK_MS;

const mapSource = (source: SourceDetails) => ({
  id: source.id,
  url: source.url,
  status: source.status,
  kind: source.kind,
  name: source.name,
  progress: source.progress,
  minutes: source.minutes,
  can_read_again: source.status === "ready" || source.status === "failed" || isStuck(source),
  message: source.status === "failed" ? describeFailure(source.url, source.failure ?? "").message : null,
});

export async function getSourcesService(assessmentId: number, { id, role }: Requester) {
  const { externalLinks } = await loadAssessmentForWriting(assessmentId, id, role);
  const links = externalLinks ?? [];
  const sources = await loadSourceDetails(assessmentId);
  return sources.sort((a, b) => links.indexOf(a.url) - links.indexOf(b.url)).map(mapSource);
}

async function findSource(assessmentId: number, sourceId: number): Promise<AssessmentSource> {
  const [source] = await db
    .select()
    .from(assessmentSources)
    .where(and(eq(assessmentSources.id, sourceId), eq(assessmentSources.assessmentId, assessmentId)))
    .limit(1);
  if (!source) throw new NotFoundError("Source");
  return source;
}

interface PartsQuery {
  page: number;
  show: "all" | "used" | "left_out";
}

/** One page of the parts, because a book has hundreds of them. */
export async function getSourcePartsService(assessmentId: number, sourceId: number, { page, show }: PartsQuery, { id, role }: Requester) {
  await loadAssessmentForWriting(assessmentId, id, role);
  const source = await findSource(assessmentId, sourceId);
  const { content, choices } = source;
  const all = (content?.parts ?? []).map((part) => ({
    id: part.id,
    page: part.page || null,
    text: part.text,
    reason: part.dropped ?? null,
    is_used: isUsed(part, choices),
    is_chosen: choices[part.id] !== undefined,
  }));
  const shown = show === "all" ? all : all.filter(({ is_used }) => is_used === (show === "used"));
  const used = all.filter(({ is_used }) => is_used).length;
  return {
    source: mapSource(source),
    parts: shown.slice((page - 1) * PARTS_PER_PAGE, page * PARTS_PER_PAGE),
    page,
    page_count: Math.max(1, Math.ceil(shown.length / PARTS_PER_PAGE)),
    counts: { all: all.length, used, left_out: all.length - used },
    unread_pages: content?.unreadPages ?? [],
    is_doubtful: Boolean(content?.isDoubtful),
  };
}

/** Leaves parts out or brings them back. Prepared exams and previews are written again. */
export async function chooseSourcePartsService(
  assessmentId: number,
  sourceId: number,
  { partIds, use }: { partIds: number[]; use: boolean },
  { id, role }: Requester
) {
  await loadAssessmentForWriting(assessmentId, id, role);
  await db.transaction(async (trx) => {
    const [source] = await trx
      .select()
      .from(assessmentSources)
      .where(and(eq(assessmentSources.id, sourceId), eq(assessmentSources.assessmentId, assessmentId)))
      .limit(1)
      .for("update");
    if (!source) throw new NotFoundError("Source");
    const { content, status } = source;
    if (!content || status !== "ready") throw new ConflictError("This source is being read again. Wait until it is ready.");
    const choices = { ...source.choices };
    const chosen = new Set(partIds);
    for (const part of content.parts) {
      if (!chosen.has(part.id)) continue;
      // What the cleaning found anyway needs no note.
      if (use === !part.dropped) delete choices[part.id];
      else choices[part.id] = use ? "keep" : "drop";
    }
    await trx
      .update(assessmentSources)
      .set({ choices, textHash: hashUsedText(content, choices), changedAt: new Date() })
      .where(eq(assessmentSources.id, sourceId));
    await trx.update(assessments).set({ updatedAt: new Date() }).where(eq(assessments.id, assessmentId));
  });
}

/** Reads a link once more, because it has changed or failed. Choices about text that stays the same are kept. */
export async function readSourceAgainService(assessmentId: number, sourceId: number, { id, role }: Requester) {
  await loadAssessmentForWriting(assessmentId, id, role);
  const source = await findSource(assessmentId, sourceId);
  if (!mapSource(source).can_read_again) throw new ConflictError("This source is being read already.");
  await db
    .update(assessmentSources)
    .set({ status: "waiting", progress: 0, failure: null, readCount: source.readCount + 1, tries: 0, changedAt: new Date() })
    .where(and(eq(assessmentSources.id, sourceId), eq(assessmentSources.readCount, source.readCount)));
  await startReadingSources(assessmentId);
}
