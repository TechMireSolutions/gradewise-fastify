import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";
import { AppError } from "../../utils/errors.js";
import { getInstructorEphemeralProvider } from "../config/byok.service.js";
import { loadAssessmentForManagement, loadQuestionBlocks } from "./assessments-common.js";
import type { ReplaceQuestionInput } from "./assessments.schema.js";
import { explainNothingToWriteFrom, hasSomethingToWriteFrom, writeQuestions } from "./question-writer.js";
import { normalizeQuestionsForBlocks } from "./question-parsing.js";
import type { QuestionBlockLike } from "./prompts/question-types.js";
import { gatherAssessmentContext } from "./source-context.js";
import { takeExcerpt } from "./text-excerpts.js";

/** One question needs only a part of the linked web pages. */
const MAX_WEB_CHARS = 4_000;

/** Writes one new question of the asked type that is not among `existing`. */
export async function replaceQuestionService(
  assessmentId: number,
  { questionType, blockId, language, existing }: ReplaceQuestionInput,
  user: { id: number; role: string }
): Promise<object> {
  const assessment = await loadAssessmentForManagement(assessmentId, user.id, user.role);
  const provider = (await getInstructorEphemeralProvider(assessment.instructorId)) ?? undefined;
  const blocks = await loadQuestionBlocks(assessmentId);
  const block: QuestionBlockLike = {
    ...(blocks.find((candidate) => candidate.id === blockId && candidate.questionType === questionType) ??
      blocks.find((candidate) => candidate.questionType === questionType) ?? {
      ...QUESTION_BLOCK_DEFAULTS,
      questionType,
    }),
    questionCount: 1,
  };

  // The sources are spread over as many questions as the paper has, and a random
  // share of them is used, so that asking twice does not ask about the same page.
  const shares = Math.max(1, existing.length);
  const context = await gatherAssessmentContext(assessmentId, [{ ...block, questionCount: shares }], provider);
  if (!hasSomethingToWriteFrom(assessment, blocks, context)) throw explainNothingToWriteFrom(context);
  const page = context.assignments[Math.floor(Math.random() * context.assignments.length)];

  const { questions, error } = await writeQuestions({
    assessment,
    blocks: [block],
    context: { extraText: takeExcerpt(context.extraText, MAX_WEB_CHARS), assignments: page ? [page] : [] },
    language,
    ephemeralProvider: provider,
    existing: existing.filter((text) => text.trim()),
  });
  if (!questions[0]) {
    if (error) throw error;
    throw new AppError("NO_NEW_QUESTION", "The AI did not write a new question. Please try again.", 502);
  }
  return normalizeQuestionsForBlocks(questions, [block])[0] as object;
}
