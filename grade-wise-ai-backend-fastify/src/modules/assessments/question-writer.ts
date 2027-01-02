/**
 * Writes all questions of one exam: in calls small enough for complete
 * replies, asking again only for what is missing, repeated or not as asked.
 * The preview, real exams and replacing one question share it, so a preview
 * shows what students would get.
 */
import type { Assessment, PassageText } from "../../db/schema.js";
import { type EphemeralProviderConfig, generateContent } from "../../ai/generate.js";
import { runWithConcurrency } from "../../utils/concurrency.js";
import { ServiceUnavailableError, errorMessage } from "../../utils/errors.js";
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
import { groupByPassage, inGroups, planQuestions } from "./question-batches.js";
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

interface ExamInput {
  assessment: ExamDetails;
  blocks: QuestionBlockLike[];
  context: Pick<AssessmentContext, "assignments"> & Partial<Pick<AssessmentContext, "focus">>;
  language: string;
  /** The text of each passage that blocks refer to. Questions about a missing one are not written. */
  passages?: ReadonlyArray<PassageText | null>;
}

/** An AI call as the instructor sees it. */
export interface PlannedCall extends QuestionPrompt {
  /** What it writes, and from where. */
  label: string;
}

interface ExamCall extends PlannedCall {
  requests: QuestionRequest[];
}

/** The AI calls that write an exam, before anything is asked again. */
export function planExamCalls(exam: ExamInput, existing: string[] = []): ExamCall[] {
  const { blocks, context, language, passages } = exam;
  const groups = planQuestions({ ...context, blocks, language, passages });
  const totalQuestions = groups.reduce((sum, group) => sum + group.length, 0);
  return groups.map((requests) => buildCall(exam, requests, existing, totalQuestions));
}

function buildCall(
  { assessment, language }: Pick<ExamInput, "assessment" | "language">,
  requests: QuestionRequest[],
  existing: string[],
  totalQuestions: number
): ExamCall {
  const prompt = buildQuestionPrompt({
    title: assessment.title,
    instructions: assessment.prompt,
    language,
    requests,
    existing: existing.slice(-MAX_AVOIDED).map((text) => text.trim().slice(0, MAX_AVOIDED_LENGTH)),
    totalQuestions,
  });
  return { ...prompt, requests, label: describeRequests(requests) };
}

/** "Q1-Q4 from p. 3, p. 7". */
function describeRequests(requests: QuestionRequest[]): string {
  const pages = requests.flatMap(({ page }) => page ?? []);
  const showName = new Set(pages.map((page) => page.sourceName)).size > 1;
  const from = pages.length > 0 ? ` from ${pages.map((page) => formatPageLabel(page, showName)).join(", ")}` : "";
  return `${formatQuestionIds(requests.map(({ index }) => index))}${from}`;
}

/** Roughly: a token is about four Latin characters, or two of the Arabic script. */
export function estimateTokens(calls: QuestionPrompt[]): number {
  const text = calls.map(({ system, prompt }) => system + prompt).join("");
  const arabic = text.match(/\p{Script=Arabic}/gu)?.length ?? 0;
  return Math.ceil((text.length - arabic) / 4 + arabic / 2);
}

/** All calls as one text, for the instructor's AI Prompt tab. */
export function describeExamCalls(calls: PlannedCall[]): string {
  // Passages, and the questions about them, have rules of their own.
  const systems = [...new Set(calls.map(({ system }) => system))];
  const rules = systems.map((system) => {
    const users = calls.flatMap((call, index) => (call.system === system ? [index + 1] : []));
    return `===== Rules sent with ${systems.length > 1 ? `AI call ${users.join(", ")}` : "every AI call"} =====\n${system}`;
  });
  const parts = calls.map(({ label, prompt }, i) => `===== AI call ${i + 1} of ${calls.length}: ${label} =====\n${prompt}`);
  return [...rules, ...parts].join("\n\n");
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
  // Longer than the requests when a passage is missing.
  const slots = input.blocks.flatMap((block) => Array.from({ length: block.questionCount }, () => block));
  const questions: Array<RawQuestion | null> = slots.map(() => null);
  /** Repeated questions and those not quite as asked, used after all when no better one could be written. */
  const spares: Array<RawQuestion | null> = slots.map(() => null);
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
    await run(groupByPassage(missing).flatMap((group) => inGroups(group, callSize)).map((group) => buildCall(input, group, written, requests.length)));
    if (missing.every(({ index }) => !questions[index] && !spares[index])) break;
  }

  return {
    questions: slots.map((block, index) => {
      const question = questions[index] ?? spares[index];
      return question ? finishQuestion(question, block.questionType, language) : null;
    }),
    error,
  };
}
