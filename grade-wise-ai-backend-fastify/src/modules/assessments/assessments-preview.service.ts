import type { Assessment, Passage, PassageText, QuestionBlock } from "../../db/schema.js";
import { mapLanguageCode, type EphemeralProviderConfig } from "../../ai/generate.js";
import { gatherAssessmentContext } from "./source-context.js";
import type { FailedLink } from "./source-failures.js";
import { normalizeQuestionsForBlocks } from "./question-parsing.js";
import { type PageCoverage } from "./source-pages.js";
import { explainNothingToWriteFrom, hasSomethingToWriteFrom } from "./exam-sources.js";
import { planWholeExam, writePassagesAndQuestions } from "./exam-writer.js";
import { loadPassages } from "./passages.service.js";
import { describeExamCalls, estimateTokens } from "./question-writer.js";
import { loadAssessmentForWriting, requireQuestionBlocks } from "./assessments-common.js";
import { buildPreviewCacheKey, TtlPromiseCache } from "./preview-cache.js";
import { resolveAssessmentAiKey } from "../config/assessment-ai-key.js";

/** How long a generated preview paper is reused before a fresh one is made. */
const PREVIEW_CACHE_TTL_MS = 15 * 60_000;
const previewCache = new TtlPromiseCache<PreviewQuestionsResult>({
  ttlMs: PREVIEW_CACHE_TTL_MS,
  maxEntries: 200,
});

interface PreviewQuestionsResult {
  questions: object[];
  /** What a question's `passage` refers to. Null when its text could not be found or written. */
  passages: Array<PassageText | null>;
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
  const passages = await loadPassages(assessment.id);

  const ephemeralProvider = await resolveAssessmentAiKey(assessment);
  // A sample written with someone's own key is kept apart from the platform's.
  const payer = assessment.instituteId ? `institute-${assessment.instituteId}` : assessment.instructorId;
  const owner = ephemeralProvider
    ? `${payer}:${ephemeralProvider.provider}:${ephemeralProvider.model}`
    : "platform";

  // Reuse a recent (or still running) preview of the same unchanged assessment
  // instead of paying for a whole new paper of AI calls.
  return previewCache.getOrCreate(
    `${owner}#${buildPreviewCacheKey(assessment, language, blocks)}`,
    () => generateFreshPreview(assessment, language, { blocks, passages }, ephemeralProvider),
    // "Try again" must be able to fix these.
    ({ unwrittenCount, failedLinks }) => unwrittenCount === 0 && failedLinks.length === 0
  );
}

async function generateFreshPreview(
  assessment: Assessment,
  language: string,
  { blocks, passages }: { blocks: QuestionBlock[]; passages: Passage[] },
  ephemeralProvider: EphemeralProviderConfig | undefined
): Promise<PreviewQuestionsResult> {
  const context = await gatherAssessmentContext(assessment.id, blocks, ephemeralProvider, passages);
  if (!hasSomethingToWriteFrom(assessment, blocks, context, passages)) throw explainNothingToWriteFrom(context);

  const { questions, passages: texts, error } = await writePassagesAndQuestions({
    assessment,
    blocks,
    passages,
    context,
    language,
    ephemeralProvider,
  });
  if (error && questions.every((question) => !question)) throw error;

  return {
    questions: normalizeQuestionsForBlocks(questions, blocks),
    passages: texts,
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
  const assessment = await loadAssessmentForWriting(assessmentId, userId ?? -1, role ?? "instructor");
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
  /** What one exam sends to the AI, roughly. The replies are not included. */
  estimate: { calls: number; tokens: number };
  pageCoverage: PageCoverage;
  failedLinks: FailedLink[];
}> {
  const assessment = await loadAssessmentForWriting(assessmentId, userId, role);

  const blocks = await requireQuestionBlocks(assessmentId);
  const passages = await loadPassages(assessmentId);

  const effectiveLang = (targetLanguage || "all").toLowerCase();
  const context = await gatherAssessmentContext(assessment.id, blocks, await resolveAssessmentAiKey(assessment), passages);
  const calls = planWholeExam({ assessment, blocks, passages, context, language: effectiveLang });
  return {
    language: effectiveLang,
    languageLabel: mapLanguageCode(effectiveLang),
    unifiedPrompt: describeExamCalls(calls),
    estimate: { calls: calls.length, tokens: estimateTokens(calls) },
    pageCoverage: context.coverage,
    failedLinks: context.failedLinks,
  };
}
