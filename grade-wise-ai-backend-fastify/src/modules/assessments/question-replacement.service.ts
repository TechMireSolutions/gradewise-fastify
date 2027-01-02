import type { EphemeralProviderConfig } from "../../ai/generate.js";
import type { Assessment } from "../../db/schema.js";
import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";
import { AppError } from "../../utils/errors.js";
import { resolveAssessmentAiKey } from "../config/assessment-ai-key.js";
import { loadAssessmentForWriting, loadQuestionBlocks } from "./assessments-common.js";
import type { ReplaceQuestionInput } from "./assessments.schema.js";
import { explainNothingToWriteFrom, hasSomethingToWriteFrom } from "./exam-sources.js";
import { writeQuestions } from "./question-writer.js";
import { normalizeQuestionsForBlocks } from "./question-parsing.js";
import type { QuestionBlockLike } from "./question-types/types.js";
import { type AssessmentContext, gatherAssessmentContext } from "./source-context.js";

/** Writes one new question of the asked type that is not among `existing`. */
export async function replaceQuestionService(
  assessmentId: number,
  { questionType, blockId, language, existing, passage }: ReplaceQuestionInput,
  user: { id: number; role: string }
): Promise<object> {
  const assessment = await loadAssessmentForWriting(assessmentId, user.id, user.role);
  const provider = await resolveAssessmentAiKey(assessment);
  const blocks = await loadQuestionBlocks(assessmentId);
  const block: QuestionBlockLike = {
    ...(blocks.find((candidate) => candidate.id === blockId && candidate.questionType === questionType) ??
      blocks.find((candidate) => candidate.questionType === questionType) ?? {
      ...QUESTION_BLOCK_DEFAULTS,
      questionType,
    }),
    questionCount: 1,
    // The passage as it stands on the paper, which may have been edited, is the only one there is.
    passage: passage ? 0 : null,
  };

  const source = passage ? undefined : await pickSource(assessment, block, { existing, provider });
  const { questions, error } = await writeQuestions({
    assessment,
    blocks: [block],
    context: source ?? { assignments: [] },
    language,
    passages: passage && [passage],
    ephemeralProvider: provider,
    existing: existing.filter((text) => text.trim()),
  });
  if (!questions[0]) {
    if (error) throw error;
    throw new AppError("NO_NEW_QUESTION", "The AI did not write a new question. Please try again.", 502);
  }
  return normalizeQuestionsForBlocks(questions, [block])[0] as object;
}

/** A page for the new question and what it has to follow, or nothing when it is written from the instructions. */
async function pickSource(
  assessment: Assessment,
  block: QuestionBlockLike,
  { existing, provider }: { existing: string[]; provider: EphemeralProviderConfig | undefined }
): Promise<Pick<AssessmentContext, "assignments" | "focus">> {
  // The sources are spread over as many questions as the paper has, and a random
  // share of them is used, so that asking twice does not ask about the same page.
  const shares = Math.max(1, existing.length);
  const context = await gatherAssessmentContext(assessment.id, [{ ...block, questionCount: shares }], provider);
  if (!hasSomethingToWriteFrom(assessment, [block], context)) throw explainNothingToWriteFrom(context);
  const place = Math.floor(Math.random() * context.assignments.length);
  return { assignments: context.assignments.slice(place, place + 1), focus: context.focus.slice(place, place + 1) };
}
