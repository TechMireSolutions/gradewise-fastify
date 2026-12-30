/** Matches the questions in a batched AI reply to the pages they were asked for. */
import { parseAiJson, isRecord } from "../../ai/parse-json.js";
import { rawQuestionText, rawChunkId } from "./raw-question.js";
import { normalizeQuestionsForBlocks } from "./question-parsing.js";
import type { PageQuestionTask } from "./page-question-batches.js";

function normalizeChunkId(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = String(value).trim().toUpperCase();
  const match = text.match(/C\s*(\d+)/);
  if (match) return `C${Number(match[1])}`;
  if (/^\d+$/.test(text)) return `C${Number(text)}`;
  return null;
}

function hasUsableQuestionText(entry: Record<string, unknown>): boolean {
  const text = rawQuestionText(entry);
  return typeof text === "string" && text.trim().length > 0;
}

function extractBatchEntries(raw: string): Array<Record<string, unknown>> {
  if (!raw || typeof raw !== "string") return [];
  const parsed = parseAiJson(raw);

  const candidates: unknown[] = [];
  if (Array.isArray(parsed)) {
    candidates.push(...parsed);
  } else if (isRecord(parsed)) {
    const list = parsed["questions"] ?? parsed["items"] ?? parsed["results"];
    if (Array.isArray(list)) candidates.push(...list);
    else if (
      rawChunkId(parsed) !== undefined ||
      rawQuestionText(parsed) !== undefined
    ) {
      candidates.push(parsed);
    }
  }

  return candidates.filter(isRecord);
}

interface ParsedPageQuestionBatch {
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
    const rawId = rawChunkId(entry);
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
