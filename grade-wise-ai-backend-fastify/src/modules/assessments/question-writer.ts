/**
 * Writes all questions of one exam: in calls small enough for complete
 * replies, asking again only for what is missing, repeated or not as asked.
 * The preview, real exams and replacing one question share it, so a preview
 * shows what students would get.
 */
import type { Assessment, QuestionBlock } from "../../db/schema.js";
import { type EphemeralProviderConfig, generateContent } from "../../ai/generate.js";
import { runWithConcurrency } from "../../utils/concurrency.js";
import { AppError, ServiceUnavailableError, errorMessage } from "../../utils/errors.js";
import { readAiQuestions } from "./ai-questions.js";
import { combineTranslations } from "./combined-question.js";
import { GENERATION_CONCURRENCY, MAX_REPLY_TOKENS } from "./generation-limits.js";
import { normalizeLang } from "./prompts/exam-languages.js";
import {
  type QuestionPrompt,
  type QuestionRequest,
  buildQuestionPrompt,
  formatQuestionIds,
} from "./prompts/question-prompt.js";
import type { QuestionBlockLike } from "./question-types/types.js";
import { inGroups, planQuestions } from "./question-batches.js";
import { completeQuestion, finishQuestion, isAsAsked, isUsable, matchReplies } from "./question-checks.js";
import { rawQuestionText, type RawQuestion } from "./raw-question.js";
import type { AssessmentContext } from "./source-context.js";
import { formatPageLabel } from "./source-pages.js";
import { toComparable } from "./text-compare.js";

/** Rounds of asking again. Only the first one is spent on questions that are usable but not as asked. */
const REPAIR_ROUNDS = 2;
/** How much of the questions already written is repeated to the AI. */
const MAX_AVOIDED = 60;
const MAX_AVOIDED_LENGTH = 200;

type ExamDetails = Pick<Assessment, "title" | "prompt">;

export const NOTHING_TO_WRITE_FROM = "NOTHING_TO_WRITE_FROM";

/** Without instructions or readable sources the AI would make questions up from the title. */
export function hasSomethingToWriteFrom(
  assessment: Pick<Assessment, "prompt">,
  blocks: ReadonlyArray<Pick<QuestionBlock, "instructions">>,
  context: Pick<AssessmentContext, "assignments">
): boolean {
  return Boolean(
    context.assignments.length > 0 ||
      assessment.prompt?.trim() ||
      blocks.some((block) => block.instructions?.trim())
  );
}

/** For the instructor, so it names each link and what is wrong with it. */
export function explainNothingToWriteFrom({ failedLinks }: Pick<AssessmentContext, "failedLinks">): AppError {
  const reasons = failedLinks.map(({ url, message }) => `${url}: ${message}`).join(" ");
  return new AppError(
    NOTHING_TO_WRITE_FROM,
    `There is nothing to write questions from. ${reasons || "Add AI instructions or a link."}`,
    422
  );
}

interface ExamInput {
  assessment: ExamDetails;
  blocks: QuestionBlockLike[];
  context: Pick<AssessmentContext, "assignments">;
  language: string;
}

interface ExamCall extends QuestionPrompt {
  requests: QuestionRequest[];
}

/** The AI calls that write an exam, before anything is asked again. */
export function planExamCalls(exam: ExamInput, existing: string[] = []): ExamCall[] {
  const { assessment, blocks, context, language } = exam;
  const groups = planQuestions({ ...context, blocks, instructions: assessment.prompt, language });
  const totalQuestions = groups.reduce((sum, group) => sum + group.length, 0);
  return groups.map((requests) => buildCall(exam, requests, existing, totalQuestions));
}

function buildCall(
  { assessment, language }: Pick<ExamInput, "assessment" | "language">,
  requests: QuestionRequest[],
  existing: string[],
  totalQuestions?: number
): ExamCall {
  const prompt = buildQuestionPrompt({
    title: assessment.title,
    instructions: assessment.prompt,
    language,
    requests,
    existing: existing.slice(-MAX_AVOIDED).map((text) => text.trim().slice(0, MAX_AVOIDED_LENGTH)),
    totalQuestions,
  });
  return { ...prompt, requests };
}

/** Roughly: a token is about four Latin characters, or two of the Arabic script. */
export function estimateTokens(calls: ExamCall[]): number {
  const text = calls.map(({ system, prompt }) => system + prompt).join("");
  const arabic = text.match(/\p{Script=Arabic}/gu)?.length ?? 0;
  return Math.ceil((text.length - arabic) / 4 + arabic / 2);
}

/** All calls as one text, for the instructor's AI Prompt tab. */
export function describeExamCalls(calls: ExamCall[]): string {
  const rules = `===== Rules sent with every AI call =====\n${calls[0]?.system ?? ""}`;
  const parts = calls.map(({ requests, prompt }, i) => {
    const pages = requests.flatMap(({ page }) => page ?? []);
    const showName = new Set(pages.map((page) => page.sourceName)).size > 1;
    const from = pages.length > 0 ? ` from ${pages.map((page) => formatPageLabel(page, showName)).join(", ")}` : "";
    return `===== AI call ${i + 1} of ${calls.length}: ${formatQuestionIds(requests.map(({ index }) => index))}${from} =====\n${prompt}`;
  });
  return [rules, ...parts].join("\n\n");
}

interface WriteInput extends ExamInput {
  ephemeralProvider?: EphemeralProviderConfig;
  /** Questions of the same paper, which must never come back. */
  existing?: string[];
}

export interface WrittenQuestions {
  /** In exam order. Null where the AI wrote nothing usable. */
  questions: Array<RawQuestion | null>;
  /** The first failure, to explain an exam without questions. */
  error: unknown;
}

export async function writeQuestions(input: WriteInput): Promise<WrittenQuestions> {
  const { ephemeralProvider, existing = [] } = input;
  const language = normalizeLang(input.language);
  const firstCalls = planExamCalls(input, existing);
  const requests = firstCalls.flatMap((call) => call.requests);
  const questions: Array<RawQuestion | null> = requests.map(() => null);
  /** Repeated questions and those not quite as asked, used after all when no better one could be written. */
  const spares: Array<RawQuestion | null> = requests.map(() => null);
  const known = new Set(existing.map(toComparable));
  let error: unknown = null;

  const keep = ({ index, block }: QuestionRequest, question: RawQuestion) => {
    if (!isUsable(question, block.questionType, language)) return;
    const text = toComparable(rawQuestionText(question));
    if (known.has(text)) return;
    const isRepeated = questions.some((other) => other && toComparable(rawQuestionText(other)) === text);
    if (isRepeated || !isAsAsked(question, block, language)) spares[index] ??= question;
    else questions[index] = question;
  };
  const run = (calls: ExamCall[]) =>
    runWithConcurrency(calls, GENERATION_CONCURRENCY, async ({ system, prompt, requests: asked }) => {
      try {
        const raw = await generateContent(prompt, {
          system,
          maxOutputTokens: MAX_REPLY_TOKENS,
          temperature: 0.7,
          ephemeralProvider,
        });
        const fresh = readAiQuestions(raw).filter((question) => !known.has(toComparable(rawQuestionText(question))));
        matchReplies(fresh, asked).forEach((question, i) => {
          const request = asked[i];
          if (!question || !request) return;
          const complete = completeQuestion(question, request.block, language);
          keep(request, combineTranslations(complete, request.block.questionType));
        });
      } catch (err) {
        error ??= err;
        console.warn("[QuestionWriter] An AI call failed:", errorMessage(err));
      }
    });

  await run(firstCalls);
  const callSize = Math.max(1, ...firstCalls.map((call) => call.requests.length));
  for (let round = 0; round < REPAIR_ROUNDS; round++) {
    const missing = requests.filter(({ index }) => !questions[index] && (round === 0 || !spares[index]));
    const hasNothing = [...questions, ...spares].every((question) => !question);
    // Every provider is down: asking once more would only make a student wait.
    if (missing.length === 0 || (hasNothing && error instanceof ServiceUnavailableError)) break;

    const written = [
      ...existing,
      ...questions.flatMap((question) => (question ? [String(rawQuestionText(question))] : [])),
    ];
    await run(inGroups(missing, callSize).map((group) => buildCall(input, group, written)));
    if (missing.every(({ index }) => !questions[index] && !spares[index])) break;
  }

  return {
    questions: requests.map(({ index, block }) => {
      const question = questions[index] ?? spares[index];
      return question ? finishQuestion(question, block.questionType, language) : null;
    }),
    error,
  };
}
