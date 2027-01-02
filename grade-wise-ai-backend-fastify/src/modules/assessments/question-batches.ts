/** Plans an exam's questions: the page each is written from, and which are asked for together. */
import { questionsPerReply } from "./generation-limits.js";
import { findRelatedPage } from "./related-pages.js";
import type { QuestionFocus } from "./instruction-focus.js";
import type { PassageText } from "../../db/schema.js";
import type { QuestionRequest } from "./prompts/question-prompt.js";
import type { QuestionBlockLike } from "./question-types/types.js";
import { type SourcePage, hasPageRange, isInPageRange } from "./source-pages.js";

/** Fewer when there are pages, so that each page's text can stay long. */
const QUESTIONS_WITH_PAGES = 10;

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

/** The page to connect with among those that the instructions name. They were asked for, so sharing words is only a preference. */
function findNamedPartner({ page: own, block }: QuestionRequest, partners: readonly SourcePage[]): SourcePage | undefined {
  const others = partners.filter((page) => page.text !== own?.text && (!hasPageRange(block) || isInPageRange(page, block)));
  return (own && findRelatedPage(own, others)) ?? others[0];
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
  /** What the instructions ask of each question that is about no passage. */
  focus?: readonly QuestionFocus[];
  language: string;
  passages?: ReadonlyArray<PassageText | null>;
}

export function planQuestions({ blocks, passages = [], language, ...sources }: ExamPlan): QuestionRequest[][] {
  const slots = blocks
    .flatMap((block) => Array.from({ length: block.questionCount }, (_, place) => ({ block, place })))
    .map((slot, index) => ({ ...slot, index }));
  const aboutPassages = slots.flatMap((slot) => {
    const passage = passages[slot.block.passage ?? -1];
    return passage ? [{ ...slot, passage }] : [];
  });
  return [
    ...planFromPages(slots.filter(({ block }) => block.passage == null), { ...sources, language }),
    ...groupByPassage(aboutPassages).flatMap((group) => inGroups(group, questionsPerReply(language))),
  ];
}

/** The questions that are about no passage: from the linked pages, or from the instructions alone. */
function planFromPages(
  slots: QuestionRequest[],
  { assignments, focus = [], language }: Pick<ExamPlan, "assignments" | "focus" | "language">
): QuestionRequest[][] {
  const requests = slots.map((slot, i): QuestionRequest => ({ ...slot, page: assignments[i], topic: focus[i]?.topic }));
  const limit = questionsPerReply(language);
  if (assignments.length === 0) return inGroups(requests, limit);

  const connected = new Map(requests.flatMap((request, i) => (focus[i]?.isConnected ? [[request, focus[i].partners ?? []] as const] : [])));
  const groups = inGroups(requests, Math.min(QUESTIONS_WITH_PAGES, limit));
  for (const group of groups) {
    for (const request of group.filter((candidate) => connected.has(candidate))) {
      // The list of chapters says little about each, so it is used only when no page fits.
      const hasChapters = (request.page?.bookIdentity?.chapterMap.length ?? 0) > 0 && !hasPageRange(request.block);
      request.connectWith =
        findNamedPartner(request, connected.get(request) ?? []) ?? findPartner(request, group) ?? (hasChapters ? "chapter_map" : undefined);
    }
  }
  return groups;
}
