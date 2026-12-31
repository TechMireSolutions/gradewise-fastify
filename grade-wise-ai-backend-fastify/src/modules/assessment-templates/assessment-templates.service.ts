import { and, asc, count, eq, ne } from "drizzle-orm";
import { db } from "../../db/index.js";
import { assessmentTemplates } from "../../db/schema.js";
import { AppError, ConflictError, NotFoundError } from "../../utils/errors.js";
import type { SaveTemplateInput } from "./assessment-templates.schema.js";

const MAX_TEMPLATES = 50;

const columns = {
  id: assessmentTemplates.id,
  name: assessmentTemplates.name,
  content: assessmentTemplates.content,
  updatedAt: assessmentTemplates.updatedAt,
};

/** A template of this person only, whatever id is asked for. */
const isOwn = (ownerId: number, id: number) =>
  and(eq(assessmentTemplates.id, id), eq(assessmentTemplates.ownerId, ownerId));

const nameTaken = () => new ConflictError("You already have a template with this name.");

export function listTemplatesService(ownerId: number) {
  return db
    .select(columns)
    .from(assessmentTemplates)
    .where(eq(assessmentTemplates.ownerId, ownerId))
    .orderBy(asc(assessmentTemplates.name));
}

export async function createTemplateService(ownerId: number, { name, content }: SaveTemplateInput) {
  const [total] = await db
    .select({ templates: count() })
    .from(assessmentTemplates)
    .where(eq(assessmentTemplates.ownerId, ownerId));
  if ((total?.templates ?? 0) >= MAX_TEMPLATES) {
    throw new AppError(
      "TOO_MANY_TEMPLATES",
      `You can keep ${MAX_TEMPLATES} templates. Delete one you no longer need.`,
      422
    );
  }
  // A block's id belongs to the assessment it came from.
  const questionBlocks = content.questionBlocks.map(({ id: _id, ...block }) => block);
  const [created] = await db
    .insert(assessmentTemplates)
    .values({ ownerId, name, content: { ...content, questionBlocks } })
    .onConflictDoNothing()
    .returning(columns);
  if (!created) throw nameTaken();
  return created;
}

export async function renameTemplateService(ownerId: number, id: number, name: string) {
  const [taken] = await db
    .select({ id: assessmentTemplates.id })
    .from(assessmentTemplates)
    .where(and(eq(assessmentTemplates.ownerId, ownerId), eq(assessmentTemplates.name, name), ne(assessmentTemplates.id, id)))
    .limit(1);
  if (taken) throw nameTaken();
  const [renamed] = await db
    .update(assessmentTemplates)
    .set({ name, updatedAt: new Date() })
    .where(isOwn(ownerId, id))
    .returning(columns);
  if (!renamed) throw new NotFoundError("Template");
  return renamed;
}

export async function deleteTemplateService(ownerId: number, id: number): Promise<void> {
  const deleted = await db.delete(assessmentTemplates).where(isOwn(ownerId, id)).returning({ id: assessmentTemplates.id });
  if (deleted.length === 0) throw new NotFoundError("Template");
}
