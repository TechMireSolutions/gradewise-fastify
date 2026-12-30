/**
 * Batched page-based question generation.
 *
 * Instead of one AI call per question, questions are grouped into batches
 * (10-20 chunks by default). Each batch sends the Book Identity Card once at
 * the top, then labeled chunks (C1..Cn) with their `[SECTION]` breadcrumb and
 * cleaned body text. The model returns one question per chunk with a frozen
 * reference answer and rubric points in the same call.
 *
 * Missing or failed question indices are retried individually so the paper can
 * still hit the exact requested question count.
 */
import { type EphemeralProviderConfig, generateContent } from "../../ai/generate.js";
import { errorMessage } from "../../utils/errors.js";
import {
  type PageQuestionBatch,
  type PageQuestionTask,
  buildPageQuestionBatchPrompt,
} from "./page-question-batches.js";
import { parsePageQuestionBatchResponse } from "./page-question-parsing.js";

const MAX_BATCH_OUTPUT_TOKENS = 8_192;
const PAGE_CALL_CONCURRENCY = 4;

interface GenerateQuestionsOptions {
  ephemeralProvider?: EphemeralProviderConfig;
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  if (items.length === 0) return;
  let next = 0;
  const workers = Array.from(
    { length: Math.min(Math.max(1, limit), items.length) },
    async () => {
      while (next < items.length) {
        const index = next++;
        await worker(items[index] as T);
      }
    }
  );
  await Promise.all(workers);
}

/**
 * Runs the batched AI calls. Any question index that is missing or invalid in
 * a batch response is retried individually. Returns raw/normalized question
 * objects in question order; an entry is null only when both the batch and its
 * retry failed (the caller then fills a fallback question).
 * Throws only when every call failed, so a dead AI provider is still reported.
 */
export async function generateQuestionsPerBatch(
  batches: PageQuestionBatch[],
  options: GenerateQuestionsOptions = {}
): Promise<Array<Record<string, unknown> | null>> {
  let maxQuestionIndex = -1;
  for (const batch of batches) {
    for (const item of batch.items) {
      maxQuestionIndex = Math.max(maxQuestionIndex, item.questionIndex);
    }
  }
  const results: Array<Record<string, unknown> | null> = Array.from(
    { length: maxQuestionIndex + 1 },
    () => null
  );
  const retryItems: PageQuestionTask[] = [];
  let firstError: unknown = null;

  await runWithConcurrency(
    batches,
    PAGE_CALL_CONCURRENCY,
    async (batch) => {
      try {
        const raw = await generateContent(batch.prompt, {
          maxOutputTokens: Math.min(
            MAX_BATCH_OUTPUT_TOKENS,
            Math.max(2_048, 512 * batch.items.length + 1_024)
          ),
          temperature: 0.7,
          ephemeralProvider: options.ephemeralProvider,
        });
        const parsed = parsePageQuestionBatchResponse(raw, batch.items);
        parsed.results.forEach((result, index) => {
          const item = batch.items[index];
          if (result && item) results[item.questionIndex] = result;
        });
        retryItems.push(...parsed.missing);
      } catch (err) {
        firstError ??= err;
        retryItems.push(...batch.items);
        console.error(
          `[PageQuestions] Batch ${batch.batchIndex + 1} (${batch.items.length} questions) failed:`,
          errorMessage(err)
        );
      }
    }
  );

  await runWithConcurrency(
    retryItems,
    PAGE_CALL_CONCURRENCY,
    async (item) => {
      const prompt = item.retryPrompt ?? buildPageQuestionBatchPrompt([item], "", "en");
      try {
        const raw = await generateContent(prompt, {
          maxOutputTokens: 2_048,
          temperature: 0.7,
          ephemeralProvider: options.ephemeralProvider,
        });
        const parsed = parsePageQuestionBatchResponse(raw, [item]);
        const result = parsed.results[0] ?? null;
        if (result) results[item.questionIndex] = result;
      } catch (err) {
        firstError ??= err;
        console.error(
          `[PageQuestions] Retry for question ${item.questionIndex + 1} (chunk ${item.chunkId}) failed:`,
          errorMessage(err)
        );
      }
    }
  );

  if (batches.length > 0 && results.every((result) => result === null) && firstError) {
    throw firstError;
  }
  return results;
}
