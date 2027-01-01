import { and, asc, count, eq, inArray, ne, or } from "drizzle-orm";
import { db } from "../../db/index.js";
import { type BlockMarking, markingSets, type QuestionBlock } from "../../db/schema.js";
import { AppError, ConflictError, NotFoundError, ValidationError } from "../../utils/errors.js";
import type { Transaction } from "../auth/user-accounts.js";
import {
  findInstituteAccess,
  isManager,
  requireInstituteManager,
  requireInstituteStaff,
  type InstituteAccess,
  type Requester,
} from "../institutes/institute-access.js";
import { chooseMarkingSets } from "./marking-set-rules.js";
import type { MarkingSetInput } from "./marking-sets.schema.js";

const MAX_SETS = 50;

/** Whose sets: one person's or one institute's. */
type Owner = { ownerId: number } | { instituteId: number };

const columns = {
  id: markingSets.id,
  name: markingSets.name,
  questionType: markingSets.questionType,
  positiveMarks: markingSets.positiveMarks,
  negativeMarks: markingSets.negativeMarks,
  marking: markingSets.marking,
  updatedAt: markingSets.updatedAt,
};

const belongsTo = (owner: Owner) =>
  "ownerId" in owner ? eq(markingSets.ownerId, owner.ownerId) : eq(markingSets.instituteId, owner.instituteId);

const toValues = ({ name, questionType, positiveMarks, negativeMarks, marking }: MarkingSetInput) => ({
  name,
  questionType,
  positiveMarks: String(positiveMarks),
  negativeMarks: String(Math.abs(negativeMarks)),
  marking: marking ?? null,
});

const nameTaken = () => new ConflictError("There is already a set with this name for this question type.");

// ─── Any owner. Access is checked before these. ───────────────────────────────

const listSets = (owner: Owner) =>
  db.select(columns).from(markingSets).where(belongsTo(owner)).orderBy(asc(markingSets.questionType), asc(markingSets.name));

async function createSet(owner: Owner, input: MarkingSetInput) {
  const [total] = await db.select({ sets: count() }).from(markingSets).where(belongsTo(owner));
  if ((total?.sets ?? 0) >= MAX_SETS) {
    throw new AppError("TOO_MANY_SETS", `You can keep ${MAX_SETS} marking sets. Delete one you no longer need.`, 422);
  }
  const [created] = await db.insert(markingSets).values({ ...owner, ...toValues(input) }).onConflictDoNothing().returning(columns);
  if (!created) throw nameTaken();
  return created;
}

async function updateSet(owner: Owner, id: number, input: MarkingSetInput) {
  const { name, questionType } = input;
  const [taken] = await db
    .select({ id: markingSets.id })
    .from(markingSets)
    .where(and(belongsTo(owner), eq(markingSets.questionType, questionType), eq(markingSets.name, name), ne(markingSets.id, id)))
    .limit(1);
  if (taken) throw nameTaken();
  // The type stays: blocks that use the set have questions of that type.
  const [updated] = await db
    .update(markingSets)
    .set({ ...toValues(input), updatedAt: new Date() })
    .where(and(belongsTo(owner), eq(markingSets.id, id), eq(markingSets.questionType, questionType)))
    .returning(columns);
  if (!updated) throw new NotFoundError("Marking set");
  return updated;
}

async function deleteSet(owner: Owner, id: number): Promise<void> {
  const deleted = await db.delete(markingSets).where(and(belongsTo(owner), eq(markingSets.id, id))).returning({ id: markingSets.id });
  if (deleted.length === 0) throw new NotFoundError("Marking set");
}

// ─── A person's own sets ──────────────────────────────────────────────────────

export const listMySetsService = (ownerId: number) => listSets({ ownerId });
export const createMySetService = (ownerId: number, input: MarkingSetInput) => createSet({ ownerId }, input);
export const updateMySetService = (ownerId: number, id: number, input: MarkingSetInput) => updateSet({ ownerId }, id, input);
export const deleteMySetService = (ownerId: number, id: number) => deleteSet({ ownerId }, id);

// ─── An institute's sets ──────────────────────────────────────────────────────

/** Whether this person must mark by the institute's sets. */
const mustUseSets = (access: InstituteAccess): boolean => !access.institute.teachersCanChangeMarking && !isManager(access);

export async function listInstituteSetsService(instituteId: number, requester: Requester) {
  const access = await requireInstituteStaff(instituteId, requester);
  return { sets: await listSets({ instituteId }), isFixed: mustUseSets(access) };
}

export async function createInstituteSetService(instituteId: number, input: MarkingSetInput, requester: Requester) {
  await requireInstituteManager(instituteId, requester);
  return createSet({ instituteId }, input);
}

export async function updateInstituteSetService(instituteId: number, id: number, input: MarkingSetInput, requester: Requester) {
  await requireInstituteManager(instituteId, requester);
  return updateSet({ instituteId }, id, input);
}

export async function deleteInstituteSetService(instituteId: number, id: number, requester: Requester): Promise<void> {
  await requireInstituteManager(instituteId, requester);
  await deleteSet({ instituteId }, id);
}

// ─── Blocks that use them ─────────────────────────────────────────────────────

interface BlockWithMarking {
  id?: number;
  questionType: QuestionBlock["questionType"];
  positiveMarks: number;
  negativeMarks: number;
  marking?: BlockMarking | null;
  markingSetId?: number | null;
}

/** The blocks with the set each comes from. Refuses marking that the institute does not allow its teachers. */
export async function applyMarkingSets<T extends BlockWithMarking>(
  trx: Transaction,
  blocks: T[],
  { instituteId, requester, existing }: { instituteId?: number | null; requester: Requester; existing?: QuestionBlock[] }
): Promise<T[]> {
  const access = instituteId ? await findInstituteAccess(instituteId, requester, trx) : null;
  const isFixed = access !== null && mustUseSets(access);
  const isUsed = blocks.some(({ markingSetId }) => markingSetId);
  if (!isFixed && !isUsed) return blocks;

  const sets = await trx
    .select()
    .from(markingSets)
    .where(
      and(
        or(eq(markingSets.ownerId, requester.id), instituteId ? eq(markingSets.instituteId, instituteId) : undefined),
        inArray(markingSets.questionType, blocks.map(({ questionType }) => questionType))
      )
    )
    .orderBy(asc(markingSets.name));
  const { blocks: chosen, refused } = chooseMarkingSets(blocks, { sets, isFixed, existing });
  const [first] = refused;
  if (first !== undefined) {
    throw new ValidationError(`Block ${first + 1}: choose one of your institute's marking sets. Other marking is not allowed there.`);
  }
  return chosen;
}
