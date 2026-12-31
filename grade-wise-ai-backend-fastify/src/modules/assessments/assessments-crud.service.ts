import { db } from "../../db/index.js";
import {
  type NewQuestionBlock,
  type Assessment,
  questionBlocks,
  assessments,
  type NewAssessment,
  type QuestionBlock,
  enrollments,
  assessmentAttempts,
  studentAnswers,
  generatedQuestions,
} from "../../db/schema.js";
import { eq, sql, and, inArray } from "drizzle-orm";
import { AppError, NotFoundError, ForbiddenError, ValidationError } from "../../utils/errors.js";
import type { CreateAssessmentInput, UpdateAssessmentInput } from "./assessments.schema.js";
import {
  loadAssessmentForManagement,
  loadQuestionBlocks,
  assertCanManageAssessment,
} from "./assessments-common.js";

type BlockValues = Pick<
  NewQuestionBlock,
  "questionType" | "questionCount" | "durationPerQuestion" | "numOptions" | "leftCount" | "rightCount"
  | "instructions" | "difficulty" | "pageFrom" | "pageTo"
> & { positiveMarks: number | string; negativeMarks: number | string };

/** Copies only the block's own settings, so cloning never carries over ids or dates. */
function toBlockRows(
  blocks: BlockValues[],
  assessmentId: number,
  createdBy: number
): NewQuestionBlock[] {
  return blocks.map((b) => ({
    assessmentId,
    questionType: b.questionType,
    questionCount: b.questionCount,
    durationPerQuestion: b.durationPerQuestion,
    numOptions: b.numOptions,
    leftCount: b.leftCount,
    rightCount: b.rightCount,
    positiveMarks: String(b.positiveMarks),
    negativeMarks: String(b.negativeMarks),
    instructions: b.instructions,
    difficulty: b.difficulty,
    pageFrom: b.pageFrom,
    pageTo: b.pageTo,
    createdBy,
  }));
}

/** An assessment needs something to write every question from. */
function assertHasSource(
  prompt: string | null | undefined,
  externalLinks: string[] | null | undefined,
  blocks: ReadonlyArray<{ instructions?: string | null }>
): void {
  if (prompt?.trim() || externalLinks?.length) return;
  if (blocks.length > 0 && blocks.every((block) => block.instructions?.trim())) return;
  throw new ValidationError(
    "Provide AI instructions for the whole exam or for every question block, or add a link."
  );
}

/** The longest title the assessment form accepts. */
const MAX_FORM_TITLE_LENGTH = 200;

// ─── Create ───────────────────────────────────────────────────────────────────

export async function createAssessmentService(
  input: CreateAssessmentInput,
  instructorId: number
): Promise<Assessment> {
  const { title, prompt, externalLinks, questionBlocks: blocks, language, maxAttempts } = input;

  const hasLinks = externalLinks && externalLinks.length > 0;
  assertHasSource(prompt, externalLinks, blocks);

  return db.transaction(async (trx) => {
    const [assessment] = await trx
      .insert(assessments)
      .values({
        title: title.trim(),
        prompt: prompt?.trim() ?? null,
        externalLinks: hasLinks ? externalLinks : null,
        instructorId,
        isExecuted: false,
        language: language ?? "en",
        maxAttempts: maxAttempts ?? 1,
      } satisfies Omit<NewAssessment, "id" | "createdAt" | "updatedAt">)
      .returning();

    if (!assessment) throw new AppError("CREATE_FAILED", "Failed to create assessment", 500);

    // Store question blocks
    if (blocks.length > 0) {
      await trx.insert(questionBlocks).values(toBlockRows(blocks, assessment.id, instructorId));
    }

    return assessment;
  });
}

// ─── Clone ────────────────────────────────────────────────────────────────────

export async function cloneAssessmentService(
  sourceId: number,
  userId: number,
  role?: string
) {
  const source = await loadAssessmentForManagement(sourceId, userId, role ?? "instructor");

  const blocks = await loadQuestionBlocks(sourceId);

  return db.transaction(async (trx) => {
    const [cloned] = await trx
      .insert(assessments)
      .values({
        title: `Clone of ${source.title}`.slice(0, MAX_FORM_TITLE_LENGTH).trim(),
        prompt: source.prompt,
        externalLinks: source.externalLinks,
        instructorId: userId,
        isExecuted: false,
        language: source.language ?? "en",
        maxAttempts: source.maxAttempts ?? 1,
      } satisfies Omit<NewAssessment, "id" | "createdAt" | "updatedAt">)
      .returning();

    if (!cloned) throw new AppError("CLONE_FAILED", "Failed to clone assessment", 500);

    if (blocks.length > 0) {
      await trx.insert(questionBlocks).values(toBlockRows(blocks, cloned.id, userId));
    }

    return {
      ...mapAssessment(cloned),
      isExecuted: cloned.isExecuted,
    };
  });
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function mapBlock(b: QuestionBlock) {
  return {
    ...mapBlockForStudent(b),
    instructions: b.instructions,
    difficulty: b.difficulty,
    page_from: b.pageFrom,
    page_to: b.pageTo,
  };
}

/** Leaves out what tells the AI which questions to write: it reveals what the exam will ask. */
function mapBlockForStudent(b: QuestionBlock) {
  return {
    id: b.id,
    assessment_id: b.assessmentId,
    question_type: b.questionType,
    question_count: b.questionCount,
    duration_per_question: b.durationPerQuestion,
    num_options: b.numOptions,
    num_first_side: b.leftCount,
    num_second_side: b.rightCount,
    positive_marks: b.positiveMarks,
    negative_marks: b.negativeMarks,
    created_by: b.createdBy,
    created_at: b.createdAt,
  };
}

function mapAssessment(a: Assessment) {
  return {
    id: a.id,
    title: a.title,
    prompt: a.prompt,
    external_links: a.externalLinks,
    instructor_id: a.instructorId,
    is_executed: a.isExecuted,
    language: a.language ?? "en",
    max_attempts: a.maxAttempts ?? 1,
    created_at: a.createdAt,
    updated_at: a.updatedAt,
  };
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getInstructorAssessmentsService(instructorId: number) {
  const rows = await db
    .select()
    .from(assessments)
    .where(eq(assessments.instructorId, instructorId))
    .orderBy(sql`${assessments.createdAt} DESC`);

  return rows.map(mapAssessment);
}

export async function getAssessmentService(
  assessmentId: number,
  userId: number,
  role: string
) {
  const result = await db
    .select()
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);

  const assessment = result[0];
  if (!assessment) throw new NotFoundError("Assessment");

  const isInstructor = role === "instructor";
  const isStudent = role === "student";

  if (isInstructor && assessment.instructorId !== userId) {
    throw new ForbiddenError("Access denied to this assessment");
  }

  if (isStudent) {
    const enrollment = await db
      .select({ id: enrollments.id })
      .from(enrollments)
      .where(and(eq(enrollments.assessmentId, assessmentId), eq(enrollments.studentId, userId)))
      .limit(1);
    if (!enrollment[0]) {
      throw new ForbiddenError("You are not enrolled in this assessment");
    }
  }

  const [blocks, countResult] = await Promise.all([
    loadQuestionBlocks(assessmentId),
    db.select({ count: sql<number>`count(*)` }).from(enrollments).where(eq(enrollments.assessmentId, assessmentId)),
  ]);

  return {
    ...mapAssessment(assessment),
    // The prompt and sources reveal what the exam will ask.
    ...(isStudent ? { prompt: null, external_links: [] } : {}),
    question_blocks: blocks.map(isStudent ? mapBlockForStudent : mapBlock),
    enrolled_count: Number(countResult[0]?.count ?? 0),
  };
}

// ─── Update ───────────────────────────────────────────────────────────────────

export async function updateAssessmentService(
  assessmentId: number,
  input: UpdateAssessmentInput,
  userId: number,
  role?: string
): ReturnType<typeof getAssessmentService> {
  const updateData: Partial<NewAssessment> = { updatedAt: new Date() };
  if (input.title) updateData.title = input.title.trim();
  if (input.prompt !== undefined) updateData.prompt = input.prompt?.trim() ?? null;
  if (input.externalLinks !== undefined) updateData.externalLinks = input.externalLinks;
  if (input.language !== undefined) updateData.language = input.language;
  if (input.maxAttempts !== undefined) updateData.maxAttempts = input.maxAttempts;

  await db.transaction(async (trx) => {
    const [existing] = await trx
      .select()
      .from(assessments)
      .where(eq(assessments.id, assessmentId))
      .limit(1)
      .for("update");

    if (!existing) throw new NotFoundError("Assessment");
    assertCanManageAssessment(existing, userId, role ?? "instructor");
    if (input.prompt !== undefined || input.externalLinks !== undefined || input.questionBlocks) {
      assertHasSource(
        input.prompt !== undefined ? input.prompt : existing.prompt,
        input.externalLinks ?? existing.externalLinks,
        input.questionBlocks ?? (await loadQuestionBlocks(assessmentId, trx))
      );
    }

    const [updated] = await trx
      .update(assessments)
      .set(updateData)
      .where(eq(assessments.id, assessmentId))
      .returning();

    if (!updated) throw new NotFoundError("Assessment");

    // Replace question blocks if provided
    if (input.questionBlocks) {
      await trx.delete(questionBlocks).where(eq(questionBlocks.assessmentId, assessmentId));
      await trx.insert(questionBlocks).values(toBlockRows(input.questionBlocks, assessmentId, userId));
    }

  });

  return getAssessmentService(assessmentId, userId, role ?? "instructor");
}

// ─── Delete ───────────────────────────────────────────────────────────────────

export async function deleteAssessmentService(
  assessmentId: number,
  userId: number,
  role: string
): Promise<void> {
  await db.transaction(async (trx) => {
    const [existing] = await trx
      .select()
      .from(assessments)
      .where(eq(assessments.id, assessmentId))
      .limit(1)
      .for("update");

    if (!existing) throw new NotFoundError("Assessment");
    assertCanManageAssessment(existing, userId, role);

    // Remove attempts and their graded data first so executed assessments can
    // be deleted cleanly along with all dependent rows.
    const attempts = await trx
      .select({ id: assessmentAttempts.id })
      .from(assessmentAttempts)
      .where(eq(assessmentAttempts.assessmentId, assessmentId));
    const attemptIds = attempts.map((a) => a.id);
    if (attemptIds.length > 0) {
      await trx.delete(studentAnswers).where(inArray(studentAnswers.attemptId, attemptIds));
      await trx.delete(generatedQuestions).where(inArray(generatedQuestions.attemptId, attemptIds));
      await trx.delete(assessmentAttempts).where(eq(assessmentAttempts.assessmentId, assessmentId));
    }

    // Cascade: delete remaining dependents before the assessment itself
    await trx.delete(enrollments).where(eq(enrollments.assessmentId, assessmentId));
    await trx.delete(questionBlocks).where(eq(questionBlocks.assessmentId, assessmentId));
    await trx.delete(assessments).where(eq(assessments.id, assessmentId));
  });
}
