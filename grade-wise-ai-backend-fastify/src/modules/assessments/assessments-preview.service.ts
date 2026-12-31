import type { Assessment, QuestionBlock } from "../../db/schema.js";
import { mapLanguageCode, type EphemeralProviderConfig } from "../../ai/generate.js";
import { gatherAssessmentContext } from "./source-context.js";
import type { FailedLink } from "./source-links.js";
import { buildBlockPrompt } from "./question-prompts.js";
import { normalizeLang } from "./prompt-languages.js";
import { normalizeQuestionsForBlocks } from "./question-parsing.js";
import { rawQuestionText } from "./raw-question.js";
import { type PageCoverage } from "./source-pages.js";
import { buildPageQuestionBatches, describePageQuestionPrompts } from "./page-question-batches.js";
import {
  buildExamParts,
  describeExamParts,
  explainNothingToWriteFrom,
  hasSomethingToWriteFrom,
  writeQuestions,
} from "./question-writer.js";
import { toQuestionContent } from "../student-assessments/question-content.js";
import { loadAssessmentForManagement, requireQuestionBlocks } from "./assessments-common.js";
import { buildPreviewCacheKey, TtlPromiseCache } from "./preview-cache.js";
import { getInstructorEphemeralProvider } from "../config/byok.service.js";

/** How long a generated preview paper is reused before a fresh one is made. */
const PREVIEW_CACHE_TTL_MS = 15 * 60_000;
const previewCache = new TtlPromiseCache<PreviewQuestionsResult>({
  ttlMs: PREVIEW_CACHE_TTL_MS,
  maxEntries: 200,
});

interface PreviewQuestionsResult {
  questions: object[];
  /** Questions the AI did not write. They are marked `is_placeholder`. */
  unwrittenCount: number;
  pageCoverage: PageCoverage;
  failedLinks: FailedLink[];
}

export async function generatePreviewQuestionsWithCoverage(
  assessment: Assessment,
  language: string
): Promise<PreviewQuestionsResult> {
  const blocks = await requireQuestionBlocks(assessment.id);

  const ephemeralProvider = await getInstructorEphemeralProvider(assessment.instructorId);
  if (ephemeralProvider) {
    // Do not reuse a platform-generated preview when the instructor's own key
    // is active; the instructor's provider should actually be used.
    return generateFreshPreview(assessment, language, blocks, ephemeralProvider);
  }

  // Reuse a recent (or still running) preview of the same unchanged assessment
  // instead of paying for a whole new paper of AI calls.
  return previewCache.getOrCreate(
    buildPreviewCacheKey(assessment, language, blocks),
    () => generateFreshPreview(assessment, language, blocks, null),
    // "Try again" must be able to fix these.
    ({ unwrittenCount, failedLinks }) => unwrittenCount === 0 && failedLinks.length === 0
  );
}

async function generateFreshPreview(
  assessment: Assessment,
  language: string,
  blocks: QuestionBlock[],
  ephemeralProvider: EphemeralProviderConfig | null = null
): Promise<PreviewQuestionsResult> {
  const context = await gatherAssessmentContext(assessment.id, blocks, ephemeralProvider ?? undefined);
  if (!hasSomethingToWriteFrom(assessment, blocks, context)) throw explainNothingToWriteFrom(context);

  const { questions, error } = await writeQuestions({
    assessment,
    blocks,
    context,
    language,
    ephemeralProvider: ephemeralProvider ?? undefined,
    // All four languages are for reading and printing only, so its answers need not be gradable.
    isUsable: (question, questionType) =>
      normalizeLang(language) === "all"
        ? Boolean(String(rawQuestionText(question) ?? "").trim()) && question["is_placeholder"] !== true
        : toQuestionContent(question, questionType) !== null,
  });
  if (error && questions.every((question) => !question)) throw error;

  return {
    questions: normalizeQuestionsForBlocks(questions, blocks),
    unwrittenCount: questions.filter((question) => !question).length,
    pageCoverage: context.coverage,
    failedLinks: context.failedLinks,
  };
}

export async function previewQuestionsService(
  assessmentId: number,
  language = "en",
  userId?: number,
  role?: string
): Promise<PreviewQuestionsResult> {
  const assessment = await loadAssessmentForManagement(assessmentId, userId ?? -1, role ?? "instructor");
  return generatePreviewQuestionsWithCoverage(assessment, language);
}

export async function getAssessmentAIPromptService(
  assessmentId: number,
  userId: number,
  role: string,
  targetLanguage?: string
): Promise<{
  language: string;
  languageLabel: string;
  unifiedPrompt: string;
  pageCoverage: PageCoverage;
  failedLinks: FailedLink[];
  blocks: Array<{ id: number | null; questionType: string; questionCount: number; prompt: string }>;
}> {
  const assessment = await loadAssessmentForManagement(assessmentId, userId, role);

  const blocks = await requireQuestionBlocks(assessmentId);

  const effectiveLang = (targetLanguage || "all").toLowerCase();
  const ephemeralProvider = await getInstructorEphemeralProvider(assessment.instructorId);
  const context = await gatherAssessmentContext(
    assessment.id,
    blocks,
    ephemeralProvider ?? undefined
  );
  const langLabel = mapLanguageCode(effectiveLang);
  const instructorPrompt = assessment.prompt ?? "";

  // PDF sources: show the batched chunk prompts.
  if (context.assignments.length > 0) {
    const pageBatches = buildPageQuestionBatches(
      blocks,
      context.assignments,
      instructorPrompt,
      effectiveLang,
      langLabel,
      { extraText: context.extraText }
    );
    return {
      language: effectiveLang,
      languageLabel: langLabel,
      unifiedPrompt: describePageQuestionPrompts(pageBatches),
      pageCoverage: context.coverage,
      failedLinks: context.failedLinks,
      blocks: blocks.map((block) => ({
        id: block.id,
        questionType: block.questionType,
        questionCount: block.questionCount,
        prompt: describePageQuestionPrompts(
          pageBatches.filter((batch) => batch.items.some((item) => item.block === block))
        ),
      })),
    };
  }

  const unifiedPrompt = describeExamParts(buildExamParts(assessment, blocks, context, effectiveLang));

  let questionOffset = 0;
  const mapped = blocks.map((block) => {
    const blockContext = context.forQuestions(
      Array.from({ length: block.questionCount }, (_, i) => questionOffset + i)
    );
    questionOffset += block.questionCount;
    return {
      id: block.id,
      questionType: block.questionType,
      questionCount: block.questionCount,
      prompt: buildBlockPrompt(block, instructorPrompt, blockContext, effectiveLang, langLabel),
    };
  });

  return {
    language: effectiveLang,
    languageLabel: langLabel,
    unifiedPrompt,
    pageCoverage: context.coverage,
    failedLinks: context.failedLinks,
    blocks: mapped,
  };
}
