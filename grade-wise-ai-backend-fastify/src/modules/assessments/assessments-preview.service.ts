import { db } from "../../db/index.js";
import { questionBlocks, type Assessment } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import { AppError, ServiceUnavailableError } from "../../utils/errors.js";
import {
  generateContent,
  mapLanguageCode,
  type EphemeralProviderConfig,
} from "../../ai/generate.js";
import {
  gatherAssessmentContext,
  countTotalQuestions,
  buildBlockPrompt,
  parseQuestionsFromAI,
  buildUnifiedAssignmentPrompt,
  type PageCoverage,
  parseUnifiedAssignmentQuestionsFromAI,
  normalizeQuestionsForBlocks,
} from "./question-generation.js";
import {
  buildPageQuestionPrompts,
  describePageQuestionPrompts,
  generateQuestionsPerPage,
} from "./page-question-generation.js";
import { loadAssessmentForManagement } from "./assessments-common.js";
import { buildPreviewCacheKey, TtlPromiseCache } from "./preview-cache.js";
import { getInstructorEphemeralProvider } from "../config/byok.service.js";

/** How long a generated preview paper is reused before a fresh one is made. */
const PREVIEW_CACHE_TTL_MS = 15 * 60_000;
const previewCache = new TtlPromiseCache<PreviewQuestionsResult>({
  ttlMs: PREVIEW_CACHE_TTL_MS,
  maxEntries: 200,
});

export interface PreviewQuestionsResult {
  questions: object[];
  pageCoverage: PageCoverage;
}

export async function generatePreviewQuestions(
  assessment: Assessment,
  language: string
): Promise<object[]> {
  const { questions } = await generatePreviewQuestionsWithCoverage(assessment, language);
  return questions;
}

export async function generatePreviewQuestionsWithCoverage(
  assessment: Assessment,
  language: string
): Promise<PreviewQuestionsResult> {
  const blocks = await db
    .select()
    .from(questionBlocks)
    .where(eq(questionBlocks.assessmentId, assessment.id));

  if (blocks.length === 0) {
    throw new AppError("NO_BLOCKS", "No question blocks configured for this assessment", 400);
  }

  const ephemeralProvider = await getInstructorEphemeralProvider(assessment.instructorId);
  if (ephemeralProvider) {
    // Do not reuse a platform-generated preview when the instructor's own key
    // is active; the instructor's provider should actually be used.
    return generateFreshPreview(assessment, language, blocks, ephemeralProvider);
  }

  // Reuse a recent (or still running) preview of the same unchanged assessment
  // instead of paying for a whole new paper of AI calls.
  return previewCache.getOrCreate(buildPreviewCacheKey(assessment, language, blocks), () =>
    generateFreshPreview(assessment, language, blocks, null)
  );
}

async function generateFreshPreview(
  assessment: Assessment,
  language: string,
  blocks: Array<typeof questionBlocks.$inferSelect>,
  ephemeralProvider: EphemeralProviderConfig | null = null
): Promise<PreviewQuestionsResult> {
  const context = await gatherAssessmentContext(
    assessment.id,
    countTotalQuestions(blocks),
    ephemeralProvider ?? undefined
  );
  const langLabel = mapLanguageCode(language);
  const prompt = assessment.prompt ?? "";
  const pageCoverage = context.coverage;

  // PDF sources: questions are generated in batches of labeled chunks.
  if (context.assignments.length > 0) {
    const pageBatches = buildPageQuestionPrompts(blocks, context.assignments, prompt, language, langLabel);
    const rawQuestions = await generateQuestionsPerPage(pageBatches, {
      ephemeralProvider: ephemeralProvider ?? undefined,
    });
    return { questions: normalizeQuestionsForBlocks(rawQuestions, blocks), pageCoverage };
  }

  const unifiedPrompt = buildUnifiedAssignmentPrompt(
    blocks,
    prompt,
    context.text,
    language,
    langLabel,
    assessment.title
  );

  try {
    const raw = await generateContent(unifiedPrompt, {
      maxOutputTokens: 8192,
      temperature: 0.7,
      ephemeralProvider: ephemeralProvider ?? undefined,
    });
    return { questions: parseUnifiedAssignmentQuestionsFromAI(raw, blocks), pageCoverage };
  } catch (err) {
    if (err instanceof ServiceUnavailableError) {
      throw err;
    }
    console.warn("[PreviewQuestions] Unified generation encountered error, falling back to block prompt:", err);
    const allQuestions: object[] = [];
    let lastBlockErr: unknown = null;
    let questionOffset = 0;
    for (const block of blocks) {
      const blockContext = context.forQuestions(questionOffset, block.questionCount);
      questionOffset += block.questionCount;
      try {
        const blockPrompt = buildBlockPrompt(block, prompt, blockContext, language, langLabel);
        const raw = await generateContent(blockPrompt, {
          maxOutputTokens: 4096,
          temperature: 0.7,
          ephemeralProvider: ephemeralProvider ?? undefined,
        });
        const parsed = parseQuestionsFromAI(raw, block.questionType);
        allQuestions.push(...parsed);
      } catch (blockErr) {
        lastBlockErr = blockErr;
        console.error(`[PreviewQuestions] Block ${block.id} generation failed:`, blockErr);
      }
    }
    if (allQuestions.length === 0) {
      throw lastBlockErr ?? err;
    }
    return { questions: allQuestions, pageCoverage };
  }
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
  blocks: Array<{ id: number | null; questionType: string; questionCount: number; prompt: string }>;
}> {
  const assessment = await loadAssessmentForManagement(assessmentId, userId, role);

  const blocks = await db
    .select()
    .from(questionBlocks)
    .where(eq(questionBlocks.assessmentId, assessmentId));

  if (blocks.length === 0) {
    throw new AppError("NO_BLOCKS", "No question blocks configured for this assessment", 400);
  }

  const effectiveLang = (targetLanguage || "all").toLowerCase();
  const ephemeralProvider = await getInstructorEphemeralProvider(assessment.instructorId);
  const context = await gatherAssessmentContext(
    assessment.id,
    countTotalQuestions(blocks),
    ephemeralProvider ?? undefined
  );
  const langLabel = mapLanguageCode(effectiveLang);
  const instructorPrompt = assessment.prompt ?? "";

  // PDF sources: show the batched chunk prompts.
  if (context.assignments.length > 0) {
    const pageBatches = buildPageQuestionPrompts(
      blocks,
      context.assignments,
      instructorPrompt,
      effectiveLang,
      langLabel
    );
    return {
      language: effectiveLang,
      languageLabel: langLabel,
      unifiedPrompt: describePageQuestionPrompts(pageBatches),
      pageCoverage: context.coverage,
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

  const unifiedPrompt = buildUnifiedAssignmentPrompt(
    blocks,
    instructorPrompt,
    context.text,
    effectiveLang,
    langLabel,
    assessment.title
  );

  let questionOffset = 0;
  const mapped = blocks.map((block) => {
    const blockContext = context.forQuestions(questionOffset, block.questionCount);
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
    blocks: mapped,
  };
}
