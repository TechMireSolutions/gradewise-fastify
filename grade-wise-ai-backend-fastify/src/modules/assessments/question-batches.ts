/** Plans an exam's questions: the page each is written from, and which are asked for together. */
import { questionsPerReply } from "./generation-limits.js";
import type { QuestionRequest } from "./prompts/question-prompt.js";
import type { QuestionBlockLike } from "./prompts/question-types.js";
import { type SourcePage, hasPageRange, isInPageRange } from "./source-pages.js";
import { splitText } from "./text-excerpts.js";

/** Fewer when there are pages, so that each page's text can stay long. */
const QUESTIONS_WITH_PAGES = 10;
/** How many questions at the end of an exam or block connect chapters. */
const CONNECTED_QUESTIONS = 2;

/** Shorter parts of a web text are too little to write several questions from. */
const MIN_WEB_PART = 2_000;

const CONNECTION_REQUEST_RE =
  /\b(synthesis|synthesi[sz]e|synthesi[sz]ing|cross[- ]chapter|across chapters|compare|comparison|connect|connection|integrat\w*|interdisciplinary|theme)\b/i;

/** True when the instructions ask for questions that connect chapters. */
export const asksForConnections = (instructions?: string | null): boolean =>
  CONNECTION_REQUEST_RE.test(instructions ?? "");

/** Another page of the same group, from a different chapter if there is one. */
function findPartner(request: QuestionRequest, group: QuestionRequest[]): SourcePage | undefined {
  const pages = group.flatMap(({ page }) =>
    page && page !== request.page && isInPageRange(page, request.block) ? [page] : []
  );
  return pages.find((page) => page.chapterIndex !== request.page?.chapterIndex) ?? pages[0];
}

export const inGroups = <T>(items: readonly T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));

interface ExamPlan {
  blocks: readonly QuestionBlockLike[];
  /** One page for each question, or nothing for an exam without a PDF. */
  assignments: readonly SourcePage[];
  /** Text of the linked web pages. */
  extraText?: string;
  instructions?: string | null;
  language: string;
}

/** Each call gets its own part of the web text, instead of paying for all of it every time. */
function shareWebText(groups: QuestionRequest[][], extraText: string): QuestionRequest[][] {
  const parts = splitText(extraText, groups.length, MIN_WEB_PART);
  return groups.map((group, i) => {
    const webText = parts[i % parts.length];
    return webText ? group.map((request) => ({ ...request, webText })) : group;
  });
}

export function planQuestions({ blocks, assignments, extraText = "", instructions, language }: ExamPlan): QuestionRequest[][] {
  const slots = blocks.flatMap((block) => Array.from({ length: block.questionCount }, () => block));
  const requests: QuestionRequest[] = slots.map((block, index) => ({ index, block, page: assignments[index] }));
  const limit = questionsPerReply(language);
  if (assignments.length === 0) return shareWebText(inGroups(requests, limit), extraText);

  const hasChapterMap = assignments.some((page) => (page.bookIdentity?.chapterMap.length ?? 0) > 0);
  const connected = new Set(
    asksForConnections(instructions) || hasChapterMap ? requests.slice(-CONNECTED_QUESTIONS) : []
  );
  // A block that asks for it gets it in its own last questions.
  for (const block of blocks.filter((candidate) => asksForConnections(candidate.instructions))) {
    for (const request of requests.filter((candidate) => candidate.block === block).slice(-CONNECTED_QUESTIONS)) {
      connected.add(request);
    }
  }

  const groups = inGroups(requests, Math.min(QUESTIONS_WITH_PAGES, limit));
  for (const group of groups) {
    for (const request of group.filter((candidate) => connected.has(candidate))) {
      request.connectWith =
        findPartner(request, group) ?? (hasChapterMap && !hasPageRange(request.block) ? "chapter_map" : undefined);
    }
  }
  return shareWebText(groups, extraText);
}
