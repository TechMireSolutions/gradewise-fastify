import { db } from "../../db/index.js";
import { titleOfCopy } from "./assessment-title.js";
import {
  type Assessment,
  questionBlocks,
  passages,
  assessments,
  type NewAssessment,
  enrollments,
  exams,
  assessmentAttempts,
  studentAnswers,
  generatedQuestions,
  institutes,
  users,
} from "../../db/schema.js";
import { eq, sql, and, inArray, ne } from "drizzle-orm";
import { AppError, ConflictError, NotFoundError, ForbiddenError } from "../../utils/errors.js";
import type { AssessmentScopeQuery } from "../../schemas/common.js";
import type { CreateAssessmentInput, UpdateAssessmentInput } from "./assessments.schema.js";
import {
  loadQuestionBlocks,
  assertCanManageAssessment,
  assertCanWriteAssessment,
  ASSIGNED_MESSAGE,
  loadAssessmentForWriting,
  assessmentsInScope,
  decideAssessmentAccess,
  getAssessmentAccess,
  type AssessmentAccess,
} from "./assessments-common.js";
import {
  findInstituteAccess,
  isStaffRole,
  mayCreateAssessments,
  type Requester,
} from "../institutes/institute-access.js";
import type { Transaction } from "../auth/user-accounts.js";
import { assertValidWindow } from "./exam-window.js";
import { applyMarkingSets } from "../marking-sets/marking-sets.service.js";
import { enrollOwner } from "./assessments-enrollment.service.js";
import { countPreparedExams } from "../student-assessments/prepared-exams.js";
import { mapBlock, mapBlockForStudent, saveBlocks, toBlockRows } from "./question-blocks.service.js";
import { assertHasSource } from "./exam-sources.js";
import { startReadingSources } from "../../queue/source-reading.js";
import { copySources, syncSources } from "./source-store.js";
import { loadPassages, mapPassage, savePassages, toPassageRows } from "./passages.service.js";

/** The longest title the assessment form accepts. */
const MAX_FORM_TITLE_LENGTH = 200;

/** Stops a new assessment for an institute the requester does not work in or may not add to. */
async function assertMayCreateIn(instituteId: number, requester: Requester): Promise<void> {
  const access = await findInstituteAccess(instituteId, requester);
  if (!access || !(access.isSiteAdmin || isStaffRole(access.role))) throw new ForbiddenError("You do not work in this institute.");
  if (!mayCreateAssessments(access)) {
    throw new ForbiddenError("In this institute, only the owner and admins create assessments.");
  }
}

// ─── Create ───────────────────────────────────────────────────────────────────

export async function createAssessmentService(input: CreateAssessmentInput, requester: Requester) {
  const { title, prompt, externalLinks, questionBlocks: blocks, passages: texts, language, maxAttempts, instituteId } = input;
  const instructorId = requester.id;
  if (instituteId) await assertMayCreateIn(instituteId, requester);

  const hasLinks = externalLinks && externalLinks.length > 0;
  assertHasSource({ prompt, externalLinks, blocks, passages: texts });
  assertValidWindow(input);

  const created = await db.transaction(async (trx) => {
    const [assessment] = await trx
      .insert(assessments)
      .values({
        title: title.trim(),
        prompt: prompt?.trim() ?? null,
        externalLinks: hasLinks ? externalLinks : null,
        instructorId,
        instituteId: instituteId ?? null,
        isExecuted: false,
        language: language ?? "en",
        maxAttempts: maxAttempts ?? 1,
        opensAt: input.opensAt ?? null,
        closesAt: input.closesAt ?? null,
        endsAtClose: input.endsAtClose ?? true,
        longAnswerRelease: input.longAnswerRelease ?? "at_once",
      } satisfies Omit<NewAssessment, "id" | "createdAt" | "updatedAt">)
      .returning();

    if (!assessment) throw new AppError("CREATE_FAILED", "Failed to create assessment", 500);

    // Store question blocks
    if (texts.length > 0) await trx.insert(passages).values(toPassageRows(texts, assessment.id));
    if (blocks.length > 0) {
      const marked = await applyMarkingSets(trx, blocks, { instituteId, requester });
      await trx.insert(questionBlocks).values(toBlockRows(marked, assessment.id, instructorId));
    }

    if (hasLinks) await syncSources(trx, assessment.id, externalLinks);
    await enrollOwner(trx, assessment.id, instructorId);
    return mapAssessment(assessment);
  });
  if (hasLinks) await startReadingSources(created.id);
  return created;
}

// ─── Clone ────────────────────────────────────────────────────────────────────

export async function cloneAssessmentService(
  sourceId: number,
  userId: number,
  role?: string
) {
  const requester = { id: userId, role: role ?? "instructor" };
  const source = await loadAssessmentForWriting(sourceId, userId, requester.role);
  // A copy stays in the institute, so its questions do not end up in someone's private work.
  if (source.instituteId) await assertMayCreateIn(source.instituteId, requester);

  const copy = await db.transaction(async (trx) => {
    const title = titleOfCopy(source.title).slice(0, MAX_FORM_TITLE_LENGTH).trim();
    return copyAssessment(trx, source, { title, ownerId: userId, instituteId: source.instituteId });
  });
  if (copy.externalLinks?.length) await startReadingSources(copy.id);
  return mapAssessment(copy);
}

/** Copies the details, sources, passages and question blocks, without students, results, papers or dates: a copy is for another day. */
export async function copyAssessment(
  trx: Transaction,
  source: Assessment,
  { title, ownerId, instituteId }: { title: string; ownerId: number; instituteId: number | null }
): Promise<Assessment> {
  const blocks = await loadQuestionBlocks(source.id, trx);
  const texts = await loadPassages(source.id, trx);
  const [copy] = await trx
    .insert(assessments)
    .values({
      title,
      prompt: source.prompt,
      externalLinks: source.externalLinks,
      instructorId: ownerId,
      instituteId,
      isExecuted: false,
      language: source.language ?? "en",
      maxAttempts: source.maxAttempts ?? 1,
      endsAtClose: source.endsAtClose,
      longAnswerRelease: source.longAnswerRelease,
    } satisfies Omit<NewAssessment, "id" | "createdAt" | "updatedAt">)
    .returning();

  if (!copy) throw new AppError("CLONE_FAILED", "Failed to clone assessment", 500);

  if (texts.length > 0) await trx.insert(passages).values(toPassageRows(texts, copy.id));
  if (blocks.length > 0) {
    await trx.insert(questionBlocks).values(toBlockRows(blocks, copy.id, ownerId));
  }

  if (source.externalLinks?.length) await copySources(trx, source.id, copy.id, source.externalLinks);

  await enrollOwner(trx, copy.id, ownerId);
  return copy;
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function mapAssessment(a: Assessment) {
  return {
    id: a.id,
    title: a.title,
    prompt: a.prompt,
    external_links: a.externalLinks,
    instructor_id: a.instructorId,
    institute_id: a.instituteId,
    is_executed: a.isExecuted,
    language: a.language ?? "en",
    max_attempts: a.maxAttempts ?? 1,
    opens_at: a.opensAt,
    closes_at: a.closesAt,
    ends_at_close: a.endsAtClose,
    long_answer_release: a.longAnswerRelease,
    created_at: a.createdAt,
    updated_at: a.updatedAt,
    revision: a.revision,
    exam_id: a.examId,
    pass_percent: a.passPercent,
    is_assigned: a.isAssigned,
    is_ready: a.isReady,
  };
}

const describeRights = (access: AssessmentAccess) => ({
  /** The questions and papers. */
  can_edit: access === "manage" || access === "content",
  /** Also the name, dates, attempts and students. */
  can_manage: access === "manage",
});

async function findExamTitle(examId: number | null): Promise<string | null> {
  if (!examId) return null;
  const [exam] = await db.select({ title: exams.title }).from(exams).where(eq(exams.id, examId));
  return exam?.title ?? null;
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function getAssessmentsService(query: AssessmentScopeQuery, requester: Requester) {
  const rows = await db
    .select({ assessment: assessments, instructorName: users.name, instituteName: institutes.name, examTitle: exams.title })
    .from(assessments)
    .innerJoin(users, eq(users.id, assessments.instructorId))
    .leftJoin(institutes, eq(institutes.id, assessments.instituteId))
    .leftJoin(exams, eq(exams.id, assessments.examId))
    .where(await assessmentsInScope(query, requester))
    .orderBy(sql`${assessments.createdAt} DESC`);

  // Read once for each institute, not once for each assessment.
  const instituteIds = new Set(rows.flatMap(({ assessment }) => assessment.instituteId ?? []));
  const accesses = new Map(
    await Promise.all([...instituteIds].map(async (id) => [id, await findInstituteAccess(id, requester)] as const))
  );
  return rows.map(({ assessment, instructorName, instituteName, examTitle }) => ({
    ...mapAssessment(assessment),
    ...describeRights(decideAssessmentAccess(assessment, requester, accesses.get(assessment.instituteId ?? 0) ?? null)),
    exam_title: examTitle,
    instructor_name: instructorName,
    institute_name: instituteName,
  }));
}

async function findInstitute(instituteId: number | null) {
  if (!instituteId) return null;
  const [institute] = await db
    .select({ name: institutes.name, endsAtClose: institutes.endsAtClose })
    .from(institutes).where(eq(institutes.id, instituteId));
  return institute ?? null;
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

  // Anyone who does not manage the assessment sees it as its students do.
  const access = await getAssessmentAccess(assessment, { id: userId, role });
  const isStudent = access === "none";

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

  const [institute, blocks, texts, countResult] = await Promise.all([
    findInstitute(assessment.instituteId),
    loadQuestionBlocks(assessmentId),
    loadPassages(assessmentId),
    db
      .select({ count: sql<number>`count(*)` })
      .from(enrollments)
      .where(and(eq(enrollments.assessmentId, assessmentId), ne(enrollments.studentId, assessment.instructorId))),
  ]);

  return {
    ...mapAssessment(assessment),
    // The prompt, sources and passages reveal what the exam will ask.
    ...(isStudent ? { prompt: null, external_links: [] } : { passages: texts.map(mapPassage) }),
    institute_name: institute?.name ?? null,
    ends_at_close: institute?.endsAtClose ?? assessment.endsAtClose,
    question_blocks: blocks.map(isStudent ? mapBlockForStudent : mapBlock),
    enrolled_count: Number(countResult[0]?.count ?? 0),
    ...describeRights(access),
    exam_title: await findExamTitle(assessment.examId),
    prepared_count: isStudent ? null : await countPreparedExams(assessment, blocks, texts),
  };
}

// ─── Update ───────────────────────────────────────────────────────────────────

/** What the teacher of an assigned subject leaves out. */
const MANAGED_FIELDS = ["title", "maxAttempts", "opensAt", "closesAt", "endsAtClose"] as const;

export async function updateAssessmentService(
  assessmentId: number,
  input: UpdateAssessmentInput,
  userId: number,
  role?: string
): ReturnType<typeof getAssessmentService> {
  const updateData: Partial<NewAssessment> = { updatedAt: new Date() };
  if (input.questionBlocks) updateData.isReady = true;
  if (input.title) updateData.title = input.title.trim();
  if (input.prompt !== undefined) updateData.prompt = input.prompt?.trim() ?? null;
  if (input.externalLinks !== undefined) updateData.externalLinks = input.externalLinks;
  if (input.language !== undefined) updateData.language = input.language;
  if (input.maxAttempts !== undefined) updateData.maxAttempts = input.maxAttempts;
  if (input.opensAt !== undefined) updateData.opensAt = input.opensAt;
  if (input.closesAt !== undefined) updateData.closesAt = input.closesAt;
  if (input.endsAtClose !== undefined) updateData.endsAtClose = input.endsAtClose;
  if (input.longAnswerRelease !== undefined) updateData.longAnswerRelease = input.longAnswerRelease;

  await db.transaction(async (trx) => {
    const [existing] = await trx
      .select()
      .from(assessments)
      .where(eq(assessments.id, assessmentId))
      .limit(1)
      .for("update");

    if (!existing) throw new NotFoundError("Assessment");
    const { isManager } = await assertCanWriteAssessment(existing, { id: userId, role: role ?? "instructor" }, trx);
    if (!isManager && MANAGED_FIELDS.some((field) => input[field] !== undefined)) throw new ForbiddenError(ASSIGNED_MESSAGE);
    if (input.revision !== undefined && input.revision !== existing.revision) {
      throw new ConflictError("This assessment was changed somewhere else since you opened it.");
    }
    assertValidWindow({ ...existing, ...updateData });
    if (input.prompt !== undefined || input.externalLinks !== undefined || input.questionBlocks) {
      assertHasSource({
        prompt: input.prompt !== undefined ? input.prompt : existing.prompt,
        externalLinks: input.externalLinks ?? existing.externalLinks,
        blocks: input.questionBlocks ?? (await loadQuestionBlocks(assessmentId, trx)),
        passages: input.questionBlocks ? (input.passages ?? []) : await loadPassages(assessmentId, trx),
      });
    }

    const [updated] = await trx
      .update(assessments)
      .set({ ...updateData, revision: existing.revision + 1 })
      .where(eq(assessments.id, assessmentId))
      .returning();

    if (!updated) throw new NotFoundError("Assessment");

    if (input.externalLinks !== undefined) await syncSources(trx, assessmentId, input.externalLinks ?? []);
    if (input.questionBlocks) {
      const marked = await applyMarkingSets(trx, input.questionBlocks, {
        instituteId: existing.instituteId,
        requester: { id: userId, role: role ?? "instructor" },
        existing: await loadQuestionBlocks(assessmentId, trx),
      });
      await savePassages(trx, assessmentId, input.passages ?? [], () => saveBlocks(trx, assessmentId, marked, userId));
    }
  });

  if (input.externalLinks?.length) await startReadingSources(assessmentId);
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
    await assertCanManageAssessment(existing, userId, role, trx);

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
