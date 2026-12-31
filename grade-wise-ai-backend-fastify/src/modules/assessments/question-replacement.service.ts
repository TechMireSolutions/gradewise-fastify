import { generateContent, mapLanguageCode } from "../../ai/generate.js";
import { QUESTION_BLOCK_DEFAULTS } from "../../constants/question-blocks.js";
import { AppError } from "../../utils/errors.js";
import { getInstructorEphemeralProvider } from "../config/byok.service.js";
import { loadAssessmentForManagement, loadQuestionBlocks } from "./assessments-common.js";
import type { ReplaceQuestionInput } from "./assessments.schema.js";
import { rawQuestionText } from "./raw-question.js";
import { readAiQuestions } from "./ai-questions.js";
import { explainNothingToWriteFrom, hasSomethingToWriteFrom } from "./question-writer.js";
import { normalizeQuestionsForBlocks } from "./question-parsing.js";
import { buildBlockPrompt, type QuestionBlockLike } from "./question-prompts.js";
import { gatherAssessmentContext } from "./source-context.js";

/** Enough of a question for the AI to see what it is about. */
const MAX_AVOIDED_LENGTH = 300;

const toComparable = (text: unknown) => String(text ?? "").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();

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
  const share = Math.floor(Math.random() * Math.max(1, context.assignments.length));

  const avoided = existing.map((text) => text.trim().slice(0, MAX_AVOIDED_LENGTH)).filter(Boolean);
  const instructions = [
    assessment.prompt,
    avoided.length > 0 &&
      `The paper already has these questions. Ask about something else, and do not repeat or reword any of them:\n${avoided
        .map((text) => `- ${text}`)
        .join("\n")}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const raw = await generateContent(
    buildBlockPrompt(block, instructions, context.forQuestions([share]), language, mapLanguageCode(language)),
    { maxOutputTokens: 4096, temperature: 0.9, ephemeralProvider: provider }
  );

  const known = new Set(existing.map(toComparable));
  const fresh = readAiQuestions(raw).find((question) => {
    const text = toComparable(rawQuestionText(question));
    return text && !known.has(text);
  });
  const [question] = fresh ? normalizeQuestionsForBlocks([fresh], [block]) : [];
  if (!question) {
    throw new AppError("NO_NEW_QUESTION", "The AI did not write a new question. Please try again.", 502);
  }
  return question;
}
