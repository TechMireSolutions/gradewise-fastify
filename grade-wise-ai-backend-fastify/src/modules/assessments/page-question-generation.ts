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
import {
  generateContent,
  type EphemeralProviderConfig,
} from "../../ai/generate.js";
import {
  getQuestionTypeDetail,
  normalizeLang,
  normalizeQuestionsForBlocks,
  PROMPT_LANG_PACKS,
  type QuestionBlockLike,
} from "./question-generation.js";
import {
  formatBookIdentityCard,
  formatPageLabel,
  MAX_TOTAL_PAGE_CHARS,
  type BookIdentityCard,
  type SourcePage,
} from "./source-pages.js";

export const DEFAULT_PAGE_QUESTION_BATCH_SIZE = 10;
export const MAX_PAGE_QUESTION_BATCH_SIZE = 20;
const MAX_CHARS_PER_CHUNK = 3_000;
const MIN_CHARS_PER_CHUNK = 800;
const MAX_BATCH_OUTPUT_TOKENS = 8_192;
const PAGE_CALL_CONCURRENCY = 4;

export interface PageQuestionTask {
  /** 0-based position of the question in the paper. */
  questionIndex: number;
  block: QuestionBlockLike;
  page: SourcePage;
  /** Label used in the batch prompt and response, e.g. "C1". */
  chunkId: string;
  /** Partner chunk for a cross-chapter synthesis question in this batch. */
  synthesisWithChunkId?: string;
  /** True when synthesis should use the book's chapter map instead of a batch partner. */
  synthesisWithChapterMap?: boolean;
  /** Single-item prompt used to retry this question if the batch misses it. */
  retryPrompt?: string;
}

export interface PageQuestionBatch {
  batchIndex: number;
  items: PageQuestionTask[];
  prompt: string;
}

/** Backwards-compatible alias: a prompt now represents a batch of chunks. */
export type PageQuestionPrompt = PageQuestionBatch;

export interface PageQuestionBatchOptions {
  /** Chunks/questions per AI call (default 10, max 20). */
  batchSize?: number;
  /** Force synthesis on/off; by default it is on when requested or a chapterMap exists. */
  synthesis?: boolean;
}

export interface GenerateQuestionsOptions {
  ephemeralProvider?: EphemeralProviderConfig;
}

const SYNTHESIS_REQUEST_RE =
  /\b(synthesis|synthesi[sz]e|synthesi[sz]ing|cross[- ]chapter|across chapters|compare|comparison|connect|connection|integrat\w*|interdisciplinary|theme)\b/i;

/** True when the teacher's instructions ask for synthesis / cross-chapter questions. */
export function teacherRequestedSynthesis(instructorPrompt: string): boolean {
  return SYNTHESIS_REQUEST_RE.test(instructorPrompt);
}

function resolveBatchSize(batchSize?: number): number {
  const envValue = Number(process.env["PAGE_QUESTION_BATCH_SIZE"]);
  const requested =
    batchSize ?? (Number.isFinite(envValue) && envValue > 0 ? envValue : DEFAULT_PAGE_QUESTION_BATCH_SIZE);
  if (!Number.isFinite(requested) || requested <= 0) {
    return DEFAULT_PAGE_QUESTION_BATCH_SIZE;
  }
  return Math.max(1, Math.min(MAX_PAGE_QUESTION_BATCH_SIZE, Math.floor(requested)));
}

function buildTasks(
  blocks: QuestionBlockLike[],
  assignments: SourcePage[]
): PageQuestionTask[] {
  const tasks: PageQuestionTask[] = [];
  let questionIndex = 0;
  for (const block of blocks) {
    for (let i = 0; i < block.questionCount; i++) {
      const page = assignments[questionIndex];
      if (!page) return tasks;
      tasks.push({ questionIndex, block, page, chunkId: "" });
      questionIndex++;
    }
  }
  return tasks;
}

function pickSynthesisPartner(
  task: PageQuestionTask,
  items: PageQuestionTask[]
): PageQuestionTask | undefined {
  const candidates = items.filter((other) => other !== task && other.page !== task.page);
  if (candidates.length === 0) return undefined;
  const differentChapter = candidates.filter(
    (other) => other.page.chapterIndex !== task.page.chapterIndex
  );
  return (differentChapter.length > 0 ? differentChapter : candidates)[0];
}

function uniqueBookCards(items: PageQuestionTask[]): BookIdentityCard[] {
  const cards: BookIdentityCard[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const card = item.page.bookIdentity;
    if (!card) continue;
    const key = `${card.title}\u0000${card.coreThesis}`;
    if (seen.has(key)) continue;
    seen.add(key);
    cards.push(card);
  }
  return cards;
}

/**
 * Builds the prompt for one batch: instructions, the Book Identity Card(s)
 * once at the top, the chunk plan, then labeled chunks C1..Cn with their
 * `[SECTION]` breadcrumb and cleaned text.
 */
export function buildPageQuestionBatchPrompt(
  items: PageQuestionTask[],
  instructorPrompt: string,
  language: string,
  langLabel?: string
): string {
  if (items.length === 0) return "";

  const normLang = normalizeLang(language);
  const langPack = PROMPT_LANG_PACKS[normLang] ?? PROMPT_LANG_PACKS.en;
  const languageLabel = langLabel || langPack.targetLangName;
  const cards = uniqueBookCards(items);
  const showSource = new Set(items.map((item) => item.page.sourceName ?? "")).size > 1;

  const perChunkChars = Math.max(
    MIN_CHARS_PER_CHUNK,
    Math.min(
      MAX_CHARS_PER_CHUNK,
      Math.floor(MAX_TOTAL_PAGE_CHARS / items.length)
    )
  );

  const plan = items
    .map((item) => {
      const { name, detail } = getQuestionTypeDetail(
        langPack,
        item.block.questionType,
        item.block.numOptions,
        item.block.leftCount,
        item.block.rightCount
      );
      const synthesis = item.synthesisWithChunkId
        ? ` [SYNTHESIS: connect with chunk ${item.synthesisWithChunkId}]`
        : item.synthesisWithChapterMap
          ? " [SYNTHESIS: connect with the most related chapter in the Book Card chapter map]"
          : "";
      return `- ${item.chunkId} (Question ${item.questionIndex + 1}): exactly 1 ${name} ${detail}.${synthesis}`;
    })
    .join("\n");

  const chunkBlocks = items
    .map((item) => {
      const text = item.page.text.trim();
      const body = text.length > perChunkChars ? text.slice(0, perChunkChars) : text;
      const lines = [
        `=== CHUNK ${item.chunkId} · Question ${item.questionIndex + 1} · ${formatPageLabel(item.page, showSource)} ===`,
      ];
      const breadcrumb = item.page.sectionBreadcrumb?.trim();
      if (breadcrumb) lines.push(`[SECTION] ${breadcrumb}`);
      lines.push(body);
      if (item.synthesisWithChunkId) {
        lines.push(
          `[SYNTHESIS] Connect this chunk with ${item.synthesisWithChunkId}. The question must integrate both chunks, and rubricPoints must include criteria grounded in both.`
        );
      } else if (item.synthesisWithChapterMap) {
        lines.push(
          "[SYNTHESIS] Connect this chunk with the most related chapter in the Book Card chapter map. Ground rubricPoints in both."
        );
      }
      return lines.join("\n");
    })
    .join("\n\n");

  const cardBlocks = cards.map(formatBookIdentityCard).join("\n\n");
  const languageInstruction =
    normLang === "all"
      ? "Write every question, its options, correctAnswer/referenceAnswer and rubricPoints in this order: 1) Urdu (اردو, ur) 2) English (en) 3) Arabic (العربية, ar) 4) Persian (فارسی, fa). Include a translations object with keys in this order: ur, en, ar, fa for each question."
      : `Write every question, its options, correctAnswer/referenceAnswer and rubricPoints in ${languageLabel}.`;

  const firstChunk = items[0]?.chunkId ?? "C1";
  const lastChunk = items[items.length - 1]?.chunkId ?? firstChunk;

  return `You are an exam question generator. Generate exactly ${items.length} question${items.length === 1 ? "" : "s"} from the labeled source chunks below — exactly one question per chunk.

${languageInstruction}
${instructorPrompt ? `Instructor Instructions / Topic: "${instructorPrompt}"\n` : ""}
${cardBlocks ? `${cardBlocks}\n\n` : ""}CHUNK PLAN:
${plan}

SOURCE CHUNKS (use only the text of each labeled chunk):
${chunkBlocks}

Return ONLY valid JSON (no markdown, no commentary) in this exact shape:
{
  "questions": [
    {
      "chunkId": "${firstChunk}",
      "question": "<question text>",
      "questionType": "<question type from the plan>",
      "options": ["<option 1>", "<option 2>", "<option 3>", "<option 4>"],
      "leftItems": ["<left item 1>", "<left item 2>", "<left item 3>", "<left item 4>"],
      "rightItems": ["<match for left item 1>", "<match for left item 2>", "<match for left item 3>", "<match for left item 4>"],
      "correctAnswer": "<correct option text, model answer, or JSON match mapping for matching>",
      "referenceAnswer": "<model answer for open-ended questions>",
      "rubricPoints": ["<concise criterion with point value>", "<concise criterion with point value>"],
      "translations": { "ur": {}, "en": {}, "ar": {}, "fa": {} }
    }
  ]
}

Rules:
- Return exactly one object per chunkId from ${firstChunk} to ${lastChunk}; use each chunkId exactly once and keep the plan order.
- questionType must match the type listed for that chunk in the CHUNK PLAN.
- multiple_choice: include options and correctAnswer (the exact correct option text); rubricPoints are optional.
- true_false: include options ["True", "False"] and correctAnswer.
- matching: include leftItems and rightItems as plain string arrays of the SAME length, ordered so rightItems[i] is the exact match for leftItems[i]; correctAnswer must be a JSON object mapping each leftItem to its rightItem. For language "all", also include a translations object with ur, en, ar, fa keys, each containing aligned leftItems and rightItems arrays plus correctAnswer.
- short_answer and fill_in_the_blank: include referenceAnswer and 2-5 concise rubricPoints, each with its point value (e.g. "Mentions Y (1 pt)").
- rubricPoints must be grounded in the provided chunk text; for SYNTHESIS questions ground the rubric in both chunks.
- Do not add marks, durations, or any text outside the JSON.`;
}

/**
 * Groups question tasks into batches of `batchSize` (10 by default), assigns
 * chunk labels C1..Cn per batch, marks the last 1-2 questions as synthesis
 * when requested / a chapterMap exists, and builds each batched prompt.
 */
export function buildPageQuestionBatches(
  blocks: QuestionBlockLike[],
  assignments: SourcePage[],
  instructorPrompt: string,
  language: string,
  langLabel?: string,
  options: PageQuestionBatchOptions = {}
): PageQuestionBatch[] {
  const baseTasks = buildTasks(blocks, assignments);
  if (baseTasks.length === 0) return [];

  const batchSize = resolveBatchSize(options.batchSize);
  const hasChapterMap = baseTasks.some(
    (task) => (task.page.bookIdentity?.chapterMap?.length ?? 0) > 0
  );
  const synthesisRequested =
    options.synthesis ??
    (teacherRequestedSynthesis(instructorPrompt) || hasChapterMap);

  const synthesisQuestionIndexes = new Set<number>();
  if (synthesisRequested) {
    const tail = baseTasks.slice(-Math.min(2, baseTasks.length));
    for (const task of tail) synthesisQuestionIndexes.add(task.questionIndex);
  }

  const batches: PageQuestionBatch[] = [];
  for (let start = 0; start < baseTasks.length; start += batchSize) {
    const slice = baseTasks.slice(start, start + batchSize);
    const items: PageQuestionTask[] = slice.map((task, index) => ({
      ...task,
      chunkId: `C${index + 1}`,
    }));

    for (const item of items) {
      if (!synthesisQuestionIndexes.has(item.questionIndex)) continue;
      const partner = pickSynthesisPartner(item, items);
      if (partner) item.synthesisWithChunkId = partner.chunkId;
      else if (hasChapterMap) item.synthesisWithChapterMap = true;
    }

    const prompt = buildPageQuestionBatchPrompt(
      items,
      instructorPrompt,
      language,
      langLabel
    );

    for (const item of items) {
      const partner = item.synthesisWithChunkId
        ? items.find((other) => other.chunkId === item.synthesisWithChunkId)
        : undefined;
      const retryItems: PageQuestionTask[] = partner
        ? [
            { ...item },
            {
              ...partner,
              synthesisWithChunkId: undefined,
              synthesisWithChapterMap: false,
            },
          ]
        : [
            {
              ...item,
              synthesisWithChunkId: undefined,
              synthesisWithChapterMap:
                item.synthesisWithChapterMap ||
                Boolean(
                  item.synthesisWithChunkId &&
                    item.page.bookIdentity?.chapterMap?.length
                ),
            },
          ];
      item.retryPrompt = buildPageQuestionBatchPrompt(
        retryItems,
        instructorPrompt,
        language,
        langLabel
      );
    }

    batches.push({ batchIndex: batches.length, items, prompt });
  }

  return batches;
}

/** Backwards-compatible name: prompts are now batches of chunks. */
export const buildPageQuestionPrompts = buildPageQuestionBatches;

/** Joins the batched prompts for display in the instructor's AI Prompt tab. */
export function describePageQuestionPrompts(batches: PageQuestionBatch[]): string {
  return batches
    .map((batch, batchIdx) => {
      const first = batch.items[0];
      const last = batch.items[batch.items.length - 1];
      const sources = new Set(batch.items.map((item) => item.page.sourceName ?? ""));
      const showSource = sources.size > 1;
      const pages = batch.items
        .map((item) => formatPageLabel(item.page, showSource))
        .join(", ");
      const questionRange =
        first && last && first.questionIndex !== last.questionIndex
          ? `Questions ${first.questionIndex + 1}–${last.questionIndex + 1}`
          : `Question ${(first?.questionIndex ?? 0) + 1}`;
      const chunkRange =
        first && last ? ` (${first.chunkId}–${last.chunkId})` : "";
      return `===== AI call ${batchIdx + 1} of ${batches.length}: ${questionRange}${chunkRange} ← ${pages} =====\n${batch.prompt}`;
    })
    .join("\n\n");
}

function normalizeChunkId(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim().toUpperCase();
  const match = text.match(/C\s*(\d+)/);
  if (match) return `C${Number(match[1])}`;
  if (/^\d+$/.test(text)) return `C${Number(text)}`;
  return null;
}

function hasUsableQuestionText(entry: Record<string, unknown>): boolean {
  const text = entry["question"] ?? entry["question_text"] ?? entry["questionText"];
  return typeof text === "string" && text.trim().length > 0;
}

function extractBatchEntries(raw: string): Array<Record<string, unknown>> {
  if (!raw || typeof raw !== "string") return [];
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const tryParse = (text: string): unknown => {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  };

  let parsed = tryParse(cleaned);
  if (parsed === undefined) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) parsed = tryParse(cleaned.slice(start, end + 1));
  }
  if (parsed === undefined) {
    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");
    if (start >= 0 && end > start) parsed = tryParse(cleaned.slice(start, end + 1));
  }

  const candidates: unknown[] = [];
  if (Array.isArray(parsed)) {
    candidates.push(...parsed);
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    const list = obj["questions"] ?? obj["items"] ?? obj["results"];
    if (Array.isArray(list)) candidates.push(...list);
    else if (
      "chunkId" in obj ||
      "chunk_id" in obj ||
      "question" in obj ||
      "question_text" in obj
    ) {
      candidates.push(obj);
    }
  }

  return candidates.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === "object" && !Array.isArray(item)
  );
}

export interface ParsedPageQuestionBatch {
  /** Normalized questions aligned with the batch items; null for missing/invalid ones. */
  results: Array<Record<string, unknown> | null>;
  missing: PageQuestionTask[];
}

/**
 * Parses one batched AI response and maps each returned object back to its
 * assigned chunk via `chunkId`. Missing or invalid indices are reported in
 * `missing` so the caller can retry them individually.
 */
export function parsePageQuestionBatchResponse(
  raw: string,
  items: PageQuestionTask[]
): ParsedPageQuestionBatch {
  const entries = extractBatchEntries(raw);
  const results: Array<Record<string, unknown> | null> = items.map(() => null);
  const indexByChunkId = new Map<string, number>();
  items.forEach((item, index) => indexByChunkId.set(item.chunkId, index));
  const used = new Set<number>();

  entries.forEach((entry, entryIndex) => {
    const rawId = entry["chunkId"] ?? entry["chunk_id"] ?? entry["chunkID"];
    const normalizedId = normalizeChunkId(rawId);
    let targetIndex = normalizedId ? indexByChunkId.get(normalizedId) : undefined;
    // Tolerate a response that omits chunkId but keeps the requested order.
    if (
      targetIndex === undefined &&
      (rawId === undefined || rawId === null || rawId === "")
    ) {
      targetIndex = entryIndex < items.length ? entryIndex : undefined;
    }
    if (targetIndex === undefined || used.has(targetIndex)) return;
    if (!hasUsableQuestionText(entry)) return;

    const item = items[targetIndex] as PageQuestionTask;
    const normalized = normalizeQuestionsForBlocks(
      [entry],
      [{ ...item.block, questionCount: 1 }]
    ) as Array<Record<string, unknown>>;
    const question = normalized[0];
    if (!question) return;

    results[targetIndex] = {
      ...question,
      chunkId: item.chunkId,
      pageNumber: item.page.pageNumber,
      question_order: item.questionIndex + 1,
    };
    used.add(targetIndex);
  });

  return {
    results,
    missing: items.filter((_, index) => results[index] === null),
  };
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
          err instanceof Error ? err.message : err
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
          err instanceof Error ? err.message : err
        );
      }
    }
  );

  if (batches.length > 0 && results.every((result) => result === null) && firstError) {
    throw firstError;
  }
  return results;
}

/** Backwards-compatible name: generation now runs in batches with per-item retries. */
export const generateQuestionsPerPage = generateQuestionsPerBatch;
