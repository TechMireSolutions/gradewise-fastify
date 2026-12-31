import { and, count, desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { physicalPapers, type PhysicalPaper } from "../../db/schema.js";
import { AppError, ConflictError, NotFoundError } from "../../utils/errors.js";
import { loadAssessmentForManagement, loadAssessmentForViewing } from "../assessments/assessments-common.js";
import type { SavePaperInput, UpdatePaperInput } from "./physical-papers.schema.js";

const MAX_PAPERS = 50;

/** The signed-in user, who must be allowed to manage the assessment. */
type Manager = { id: number; role: string };

/** What the list of papers shows. It leaves out the questions, which can be large. */
const summaryColumns = {
  id: physicalPapers.id,
  title: physicalPapers.title,
  language: physicalPapers.language,
  questionCount: sql<number>`jsonb_array_length(${physicalPapers.questions})`.mapWith(Number),
  downloadedAt: physicalPapers.downloadedAt,
  updatedAt: physicalPapers.updatedAt,
};
/** What a change returns: enough to make the next one. */
const stateColumns = {
  id: physicalPapers.id,
  revision: physicalPapers.revision,
  downloadedAt: physicalPapers.downloadedAt,
};
type PaperState = Pick<PhysicalPaper, "id" | "revision" | "downloadedAt">;

/** A paper of this assessment only, whatever id is asked for. */
const isPaper = (assessmentId: number, paperId: number) =>
  and(eq(physicalPapers.id, paperId), eq(physicalPapers.assessmentId, assessmentId));

export async function listPapersService(assessmentId: number, user: Manager) {
  await loadAssessmentForViewing(assessmentId, user.id, user.role);
  return db
    .select(summaryColumns)
    .from(physicalPapers)
    .where(eq(physicalPapers.assessmentId, assessmentId))
    .orderBy(desc(physicalPapers.updatedAt));
}

export async function getPaperService(assessmentId: number, paperId: number, user: Manager): Promise<PhysicalPaper> {
  await loadAssessmentForViewing(assessmentId, user.id, user.role);
  const [paper] = await db.select().from(physicalPapers).where(isPaper(assessmentId, paperId)).limit(1);
  if (!paper) throw new NotFoundError("Paper");
  return paper;
}

export async function createPaperService(
  assessmentId: number,
  input: SavePaperInput,
  user: Manager
): Promise<PaperState> {
  await loadAssessmentForManagement(assessmentId, user.id, user.role);
  const [total] = await db
    .select({ papers: count() })
    .from(physicalPapers)
    .where(eq(physicalPapers.assessmentId, assessmentId));
  if ((total?.papers ?? 0) >= MAX_PAPERS) {
    throw new AppError(
      "TOO_MANY_PAPERS",
      `An assessment can keep ${MAX_PAPERS} papers. Delete one you no longer need.`,
      422
    );
  }
  const [created] = await db
    .insert(physicalPapers)
    .values({ ...input, assessmentId, createdBy: user.id })
    .returning(stateColumns);
  return created!;
}

export async function updatePaperService(
  assessmentId: number,
  paperId: number,
  { revision, ...input }: UpdatePaperInput,
  user: Manager
): Promise<PaperState> {
  await loadAssessmentForManagement(assessmentId, user.id, user.role);
  const [updated] = await db
    .update(physicalPapers)
    .set({ ...input, revision: revision + 1, updatedAt: new Date() })
    .where(and(isPaper(assessmentId, paperId), eq(physicalPapers.revision, revision)))
    .returning(stateColumns);
  if (updated) return updated;

  const [existing] = await db
    .select({ id: physicalPapers.id })
    .from(physicalPapers)
    .where(isPaper(assessmentId, paperId))
    .limit(1);
  if (!existing) throw new NotFoundError("Paper");
  throw new ConflictError("This paper was changed somewhere else. Open it again to see the latest version.");
}

/** Notes that the paper has been handed out, so that later changes are made with care. */
export async function markPaperDownloadedService(
  assessmentId: number,
  paperId: number,
  user: Manager
): Promise<PaperState> {
  await loadAssessmentForManagement(assessmentId, user.id, user.role);
  const [updated] = await db
    .update(physicalPapers)
    .set({ downloadedAt: new Date() })
    .where(isPaper(assessmentId, paperId))
    .returning(stateColumns);
  if (!updated) throw new NotFoundError("Paper");
  return updated;
}

export async function deletePaperService(assessmentId: number, paperId: number, user: Manager): Promise<void> {
  await loadAssessmentForManagement(assessmentId, user.id, user.role);
  const deleted = await db
    .delete(physicalPapers)
    .where(isPaper(assessmentId, paperId))
    .returning({ id: physicalPapers.id });
  if (deleted.length === 0) throw new NotFoundError("Paper");
}
