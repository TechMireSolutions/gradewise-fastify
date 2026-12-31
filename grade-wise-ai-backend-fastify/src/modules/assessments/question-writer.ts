/**
 * Writes all questions of one exam: in calls small enough for complete
 * replies, asking again only for what is missing or repeated. The preview and
 * real exams share it, so a preview shows what students would get.
 */
import type { Assessment, QuestionBlock } from "../../db/schema.js";
import { type EphemeralProviderConfig, generateContent, mapLanguageCode } from "../../ai/generate.js";
import { runWithConcurrency } from "../../utils/concurrency.js";
import { AppError, ServiceUnavailableError, errorMessage } from "../../utils/errors.js";
import { readAiQuestions } from "./ai-questions.js";
import { GENERATION_CONCURRENCY, MAX_REPLY_TOKENS, questionsPerReply } from "./generation-limits.js";
import { buildPageQuestionBatches } from "./page-question-batches.js";
import { generateQuestionsPerBatch } from "./page-question-generation.js";
import { buildBlockPrompt, buildUnifiedAssignmentPrompt, type QuestionBlockLike } from "./question-prompts.js";
import { rawQuestionText, type RawQuestion } from "./raw-question.js";
import type { AssessmentContext } from "./source-context.js";

/** Rounds of asking again for missing questions. */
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
  context: Pick<AssessmentContext, "assignments" | "extraText">
): boolean {
  return Boolean(
    context.assignments.length > 0 ||
      context.extraText ||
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

interface ExamPart {
  /** Position of the part's first question in the exam. */
  start: number;
  count: number;
  prompt: string;
}

/** Cuts the blocks into groups of at most `size` questions, in exam order. */
export function splitBlocks<T extends QuestionBlockLike>(blocks: readonly T[], size: number): T[][] {
  const total = blocks.reduce((sum, block) => sum + block.questionCount, 0);
  if (total <= size) return [[...blocks]];
  const parts: T[][] = [];
  let room = 0;
  for (const block of blocks) {
    let left = block.questionCount;
    while (left > 0) {
      if (room === 0) {
        parts.push([]);
        room = size;
      }
      const questionCount = Math.min(left, room);
      parts.at(-1)?.push({ ...block, questionCount });
      left -= questionCount;
      room -= questionCount;
    }
  }
  return parts;
}

/** The prompts of an exam without PDF pages. A short exam is one prompt. */
export function buildExamParts(
  assessment: ExamDetails,
  blocks: QuestionBlockLike[],
  context: Pick<AssessmentContext, "text">,
  language: string
): ExamPart[] {
  const groups = splitBlocks(blocks, questionsPerReply(language));
  let start = 0;
  return groups.map((group, index) => {
    const partNote =
      groups.length > 1 &&
      `This is part ${index + 1} of ${groups.length} of one exam, and each part is written separately. Spread the questions over different sub-topics, and do not start with the most obvious question on the topic.`;
    const instructions = [assessment.prompt, partNote].filter(Boolean).join("\n\n");
    const count = group.reduce((sum, block) => sum + block.questionCount, 0);
    const prompt = buildUnifiedAssignmentPrompt(
      group,
      instructions,
      context.text,
      language,
      mapLanguageCode(language),
      assessment.title
    );
    start += count;
    return { start: start - count, count, prompt };
  });
}

/** Joins the prompts for display in the instructor's AI Prompt tab. */
export function describeExamParts(parts: ExamPart[]): string {
  if (parts.length === 1) return parts[0]?.prompt ?? "";
  return parts
    .map(
      ({ start, count, prompt }, index) =>
        `===== AI call ${index + 1} of ${parts.length}: Questions ${start + 1}–${start + count} =====\n${prompt}`
    )
    .join("\n\n");
}

const toComparable = (question: RawQuestion): string =>
  String(rawQuestionText(question) ?? "").toLowerCase().replace(/[\s\p{P}]+/gu, " ").trim();

const KNOWN_TYPES = new Set(["multiple_choice", "true_false", "matching", "short_answer", "fill_in_the_blank"]);

/** The type an AI question says it has, or null when it does not say. */
function statedType(question: RawQuestion): string | null {
  const type = String(question["question_type"] ?? question["questionType"] ?? "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return KNOWN_TYPES.has(type) ? type : null;
}

/** Gives each position the next reply of its type, so one skipped question does not shift the rest. */
export function matchByType(replies: RawQuestion[], types: string[]): Array<RawQuestion | null> {
  const left = [...replies];
  return types.map((type) => {
    const index = left.findIndex((question) => [type, null].includes(statedType(question)));
    return index < 0 ? null : (left.splice(index, 1)[0] ?? null);
  });
}

interface WriteInput {
  assessment: ExamDetails;
  blocks: QuestionBlock[];
  context: AssessmentContext;
  language: string;
  ephemeralProvider?: EphemeralProviderConfig;
  isUsable: (question: RawQuestion, questionType: string) => boolean;
}

export interface WrittenQuestions {
  /** In exam order. Null where the AI wrote nothing usable. */
  questions: Array<RawQuestion | null>;
  /** The first failure, to explain an exam without questions. */
  error: unknown;
}

export async function writeQuestions(input: WriteInput): Promise<WrittenQuestions> {
  const { assessment, blocks, context, language, ephemeralProvider, isUsable } = input;
  const slots = blocks.flatMap((block) => Array.from({ length: block.questionCount }, () => block));
  const questions: Array<RawQuestion | null> = slots.map(() => null);
  /** Repeated questions, used after all when no better one could be written. */
  const repeats: Array<RawQuestion | null> = slots.map(() => null);
  let error: unknown = null;

  const keep = (index: number, question: RawQuestion | null | undefined) => {
    const block = slots[index];
    if (!block || !question || !isUsable(question, block.questionType)) return;
    const text = toComparable(question);
    if (questions.some((other) => other && toComparable(other) === text)) repeats[index] ??= question;
    else questions[index] = question;
  };
  const ask = async (prompt: string): Promise<RawQuestion[]> => {
    try {
      const options = { maxOutputTokens: MAX_REPLY_TOKENS, temperature: 0.7, ephemeralProvider };
      return readAiQuestions(await generateContent(prompt, options));
    } catch (err) {
      error ??= err;
      console.warn("[QuestionWriter] An AI call failed:", errorMessage(err));
      return [];
    }
  };

  if (context.assignments.length > 0) {
    const batches = buildPageQuestionBatches(
      blocks,
      context.assignments,
      assessment.prompt ?? "",
      language,
      mapLanguageCode(language),
      { extraText: context.extraText }
    );
    try {
      const written = await generateQuestionsPerBatch(batches, { ephemeralProvider, language });
      written.forEach((question, index) => keep(index, question));
    } catch (err) {
      error = err;
      console.warn("[QuestionWriter] No page batch succeeded:", errorMessage(err));
    }
  } else {
    await runWithConcurrency(
      buildExamParts(assessment, blocks, context, language),
      GENERATION_CONCURRENCY,
      async ({ start, count, prompt }) => {
        const types = slots.slice(start, start + count).map((block) => block.questionType);
        matchByType(await ask(prompt), types).forEach((question, i) => keep(start + i, question));
      }
    );
  }

  for (let round = 0; round < REPAIR_ROUNDS; round++) {
    const missing = questions.flatMap((question, index) => (question ? [] : [index]));
    const hasNothing = missing.length === questions.length;
    // Every provider is down: asking once more would only make a student wait.
    if (missing.length === 0 || (hasNothing && error instanceof ServiceUnavailableError)) break;

    const size = questionsPerReply(language);
    const groups = [...Map.groupBy(missing, (index) => slots[index]).values()].flatMap((indexes) =>
      Array.from({ length: Math.ceil(indexes.length / size) }, (_, i) => indexes.slice(i * size, (i + 1) * size))
    );
    const avoided = questions
      .flatMap((question) => (question ? [`- ${String(rawQuestionText(question)).trim().slice(0, MAX_AVOIDED_LENGTH)}`] : []))
      .slice(-MAX_AVOIDED);
    const instructions = [
      assessment.prompt,
      avoided.length > 0 && `Do not repeat these existing questions:\n${avoided.join("\n")}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    await runWithConcurrency(groups, GENERATION_CONCURRENCY, async (indexes) => {
      const block = slots[indexes[0] ?? -1];
      if (!block) return;
      const replies = await ask(
        buildBlockPrompt(
          { ...block, questionCount: indexes.length },
          instructions,
          context.forQuestions(indexes),
          language,
          mapLanguageCode(language)
        )
      );
      const usable = replies.filter((question) => isUsable(question, block.questionType));
      indexes.forEach((index, i) => keep(index, usable[i]));
    });
    if (questions.filter((question) => !question).length === missing.length) break;
  }

  return { questions: questions.map((question, index) => question ?? repeats[index] ?? null), error };
}
