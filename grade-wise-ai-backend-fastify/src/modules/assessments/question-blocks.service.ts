/** Saves the question blocks of an assessment and prepares them for the API. */
import type { db } from "../../db/index.js";
import { type NewQuestionBlock, type QuestionBlock, questionBlocks } from "../../db/schema.js";
import { and, eq, notInArray } from "drizzle-orm";
import { loadQuestionBlocks } from "./assessments-common.js";

type BlockValues = Pick<
  NewQuestionBlock,
  "marking" | "markingSetId" | "questionType" | "questionCount" | "durationPerQuestion" | "numOptions" | "leftCount" | "rightCount"
  | "instructions" | "difficulty" | "thinkingLevel" | "settings" | "passage" | "pageFrom" | "pageTo"
> & { positiveMarks: number | string; negativeMarks: number | string };

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Copies only the block's own settings, so cloning never carries over ids or dates. */
export function toBlockRows(blocks: BlockValues[], assessmentId: number, createdBy: number): NewQuestionBlock[] {
  return blocks.map((b, position) => ({
    assessmentId,
    position,
    questionType: b.questionType,
    questionCount: b.questionCount,
    durationPerQuestion: b.durationPerQuestion,
    numOptions: b.numOptions,
    leftCount: b.leftCount,
    rightCount: b.rightCount,
    positiveMarks: String(b.positiveMarks),
    negativeMarks: String(b.negativeMarks),
    marking: b.marking ?? null,
    markingSetId: b.markingSetId ?? null,
    instructions: b.instructions ?? null,
    difficulty: b.difficulty ?? null,
    thinkingLevel: b.thinkingLevel ?? null,
    settings: b.settings ?? null,
    passage: b.passage ?? null,
    // Questions about a passage come from nowhere else.
    pageFrom: b.passage == null ? (b.pageFrom ?? null) : null,
    pageTo: b.passage == null ? (b.pageTo ?? null) : null,
    createdBy,
  }));
}

/** Saves edited blocks. Those that existed keep their id, because saved papers refer to it. */
export async function saveBlocks(
  trx: Transaction,
  assessmentId: number,
  blocks: Array<BlockValues & { id?: number }>,
  userId: number
): Promise<void> {
  // Ids left here are not used yet: one that is unknown or repeated becomes a new block.
  const free = new Set((await loadQuestionBlocks(assessmentId, trx)).map((block) => block.id));
  const rows = toBlockRows(blocks, assessmentId, userId);
  const ids = blocks.map(({ id }) => (id !== undefined && free.delete(id) ? id : null));

  await trx.delete(questionBlocks).where(
    and(eq(questionBlocks.assessmentId, assessmentId), notInArray(questionBlocks.id, ids.filter((id) => id !== null)))
  );
  const added: NewQuestionBlock[] = [];
  for (const [index, row] of rows.entries()) {
    const id = ids[index];
    if (!id) {
      added.push(row);
      continue;
    }
    const { createdBy: _createdBy, ...values } = row;
    await trx.update(questionBlocks).set(values).where(eq(questionBlocks.id, id));
  }
  if (added.length > 0) await trx.insert(questionBlocks).values(added);
}

export function mapBlock(b: QuestionBlock) {
  return {
    ...mapBlockForStudent(b),
    marking_set_id: b.markingSetId,
    instructions: b.instructions,
    difficulty: b.difficulty,
    thinking_level: b.thinkingLevel,
    page_from: b.pageFrom,
    page_to: b.pageTo,
  };
}

/** Leaves out what tells the AI which questions to write: it reveals what the exam will ask. */
export function mapBlockForStudent(b: QuestionBlock) {
  return {
    id: b.id,
    assessment_id: b.assessmentId,
    question_type: b.questionType,
    question_count: b.questionCount,
    duration_per_question: b.durationPerQuestion,
    num_options: b.numOptions,
    num_first_side: b.leftCount,
    num_second_side: b.rightCount,
    settings: b.settings,
    passage: b.passage,
    positive_marks: b.positiveMarks,
    negative_marks: b.negativeMarks,
    marking: b.marking,
    created_by: b.createdBy,
    created_at: b.createdAt,
  };
}
