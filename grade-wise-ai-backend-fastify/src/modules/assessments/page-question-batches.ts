/** Groups page-based questions into batches and writes the prompt for each one. */
import {
  BLOCK_GUIDANCE_RULE,
  type QuestionBlockLike,
  describeBlockGuidance,
  getQuestionTypeDetail,
} from "./question-prompts.js";
import { questionsPerReply } from "./generation-limits.js";
import { normalizeLang, PROMPT_LANG_PACKS } from "./prompt-languages.js";
import { uniqueBookIdentities, formatBookIdentityCard } from "./book-identity-card.js";
import { type SourcePage, charsPerPage, formatPageLabel, hasPageRange, isInPageRange } from "./source-pages.js";

const DEFAULT_PAGE_QUESTION_BATCH_SIZE = 10;
const MAX_PAGE_QUESTION_BATCH_SIZE = 20;
const MAX_EXTRA_CHARS_PER_PROMPT = 8_000;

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

interface PageQuestionBatchOptions {
  /** Chunks/questions per AI call (default 10, max 20). */
  batchSize?: number;
  /** Force synthesis on/off; by default it is on when requested or a chapterMap exists. */
  synthesis?: boolean;
  /** Text of linked web pages, added to every prompt as background. */
  extraText?: string;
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
  const candidates = items.filter(
    (other) => other !== task && other.page !== task.page && isInPageRange(other.page, task.block)
  );
  if (candidates.length === 0) return undefined;
  const differentChapter = candidates.filter(
    (other) => other.page.chapterIndex !== task.page.chapterIndex
  );
  return (differentChapter.length > 0 ? differentChapter : candidates)[0];
}

/** Each block's own guidance, once, with the chunks it applies to. */
function describeGuidance(items: PageQuestionTask[]): string {
  const chunksByBlock = Map.groupBy(items, (item) => item.block);
  const lines = [...chunksByBlock].flatMap(([block, tasks]) => {
    const guidance = describeBlockGuidance(block);
    if (!guidance) return [];
    return `- ${tasks.map((task) => task.chunkId).join(", ")}: ${guidance}`;
  });
  return lines.length > 0 ? `\nGUIDANCE FOR SOME CHUNKS:\n${lines.join("\n")}\n${BLOCK_GUIDANCE_RULE}\n` : "";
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
  langLabel?: string,
  extraText = ""
): string {
  if (items.length === 0) return "";

  const normLang = normalizeLang(language);
  const langPack = PROMPT_LANG_PACKS[normLang] ?? PROMPT_LANG_PACKS.en;
  const languageLabel = langLabel || langPack.targetLangName;
  const cards = uniqueBookIdentities(items.map((item) => item.page));
  const showSource = new Set(items.map((item) => item.page.sourceName ?? "")).size > 1;

  const perChunkChars = charsPerPage(items.length);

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
${describeGuidance(items)}
SOURCE CHUNKS (use only the text of each labeled chunk):
${chunkBlocks}
${extraText ? `\nOTHER REFERENCES (background from linked web pages; use them to add detail or to cover the same topic from another side, but keep every question answerable from its chunk or from this text):\n${extraText.slice(0, MAX_EXTRA_CHARS_PER_PROMPT)}\n` : ""}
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

  const batchSize = Math.min(resolveBatchSize(options.batchSize), questionsPerReply(language));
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
  // A block that asks for it gets it in its own last questions.
  if (options.synthesis !== false) {
    for (const block of blocks) {
      if (!teacherRequestedSynthesis(block.instructions ?? "")) continue;
      for (const task of baseTasks.filter((candidate) => candidate.block === block).slice(-2)) {
        synthesisQuestionIndexes.add(task.questionIndex);
      }
    }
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
      else if (hasChapterMap && !hasPageRange(item.block)) item.synthesisWithChapterMap = true;
    }

    const prompt = buildPageQuestionBatchPrompt(
      items,
      instructorPrompt,
      language,
      langLabel,
      options.extraText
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
        langLabel,
        options.extraText
      );
    }

    batches.push({ batchIndex: batches.length, items, prompt });
  }

  return batches;
}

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
