/** Plans an exam's questions: the page each is written from, and which are asked for together. */
import { questionsPerReply } from "./generation-limits.js";
import { findRelatedPage } from "./related-pages.js";
import type { PassageText } from "../../db/schema.js";
import type { QuestionRequest } from "./prompts/question-prompt.js";
import type { QuestionBlockLike } from "./question-types/types.js";
import { type SourcePage, hasPageRange, isInPageRange } from "./source-pages.js";

/** Fewer when there are pages, so that each page's text can stay long. */
const QUESTIONS_WITH_PAGES = 10;
/** How many questions at the end of an exam or block connect chapters. */
const CONNECTED_QUESTIONS = 2;

const CONNECTION_REQUEST_RE =
  /\b(synthesis|synthesi[sz]e|synthesi[sz]ing|cross[- ]chapter|across chapters|compare|comparison|connect|connection|integrat\w*|interdisciplinary|theme)\b/i;

/** True when the instructions ask for questions that connect chapters. */
export const asksForConnections = (instructions?: string | null): boolean =>
  CONNECTION_REQUEST_RE.test(instructions ?? "");

/**
 * Another page of the same group that is about the same things, from a different chapter if there
 * is one. Without one there is no partner: two unrelated pages give no meaningful question.
 */
function findPartner({ page: own, block }: QuestionRequest, group: QuestionRequest[]): SourcePage | undefined {
  if (!own) return undefined;
  const pages = [...new Set(group.flatMap(({ page }) => (page && page !== own && isInPageRange(page, block) ? [page] : [])))];
  const elsewhere = pages.filter((page) => page.chapterIndex !== own.chapterIndex);
  return findRelatedPage(own, elsewhere) ?? findRelatedPage(own, pages);
}

export const inGroups = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

/** Questions about different passages, or about none, are never asked for together. */
export const groupByPassage = (requests: readonly QuestionRequest[]): QuestionRequest[][] => [
  ...Map.groupBy(requests, ({ passage }) => passage).values(),
];

interface ExamPlan {
  blocks: readonly QuestionBlockLike[];
  /** One page for each question, or nothing for an exam without readable links. */
  assignments: readonly SourcePage[];
  instructions?: string | null;
  language: string;
  passages?: ReadonlyArray<PassageText | null>;
}

export function planQuestions({ blocks, passages = [], language, ...sources }: ExamPlan): QuestionRequest[][] {
  const slots = blocks.flatMap((block) => Array.from({ length: block.questionCount }, () => block)).map((block, index) => ({ block, index }));
  const aboutPassages = slots.flatMap(({ block, index }) => {
    const passage = passages[block.passage ?? -1];
    return passage ? [{ index, block, passage }] : [];
  });
  return [
    ...planFromPages(slots.filter(({ block }) => block.passage == null), { ...sources, language }),
    ...groupByPassage(aboutPassages).flatMap((group) => inGroups(group, questionsPerReply(language))),
  ];
}

/** The questions that are about no passage: from the linked pages, or from the instructions alone. */
function planFromPages(
  slots: QuestionRequest[],
  { assignments, instructions, language }: Pick<ExamPlan, "assignments" | "instructions" | "language">
): QuestionRequest[][] {
  const requests = slots.map((slot, i) => ({ ...slot, page: assignments[i] }) as QuestionRequest);
  const blocks = new Set(slots.map(({ block }) => block));
  const limit = questionsPerReply(language);
  if (assignments.length === 0) return inGroups(requests, limit);

  const hasChapterMap = assignments.some((page) => (page.bookIdentity?.chapterMap.length ?? 0) > 0);
  const isAskedFor = asksForConnections(instructions);
  const connected = new Set(isAskedFor || hasChapterMap ? requests.slice(-CONNECTED_QUESTIONS) : []);
  // A block that asks for it gets it in its own last questions.
  for (const block of [...blocks].filter((candidate) => asksForConnections(candidate.instructions))) {
    for (const request of requests.filter((candidate) => candidate.block === block).slice(-CONNECTED_QUESTIONS)) {
      connected.add(request);
    }
  }

  const groups = inGroups(requests, Math.min(QUESTIONS_WITH_PAGES, limit));
  for (const group of groups) {
    for (const request of group.filter((candidate) => connected.has(candidate))) {
      // The list of chapters says little about each, so it is used only for instructors who ask for connections.
      const mayUseChapters = hasChapterMap && !hasPageRange(request.block) && (isAskedFor || asksForConnections(request.block.instructions));
      request.connectWith = findPartner(request, group) ?? (mayUseChapters ? "chapter_map" : undefined);
    }
  }
  return groups;
}
