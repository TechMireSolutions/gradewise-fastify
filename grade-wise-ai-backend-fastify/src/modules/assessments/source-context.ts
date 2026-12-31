/** Collects the reference material behind an assessment's source links. */
import { db } from "../../db/index.js";
import { assessments } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import { annotateSourcePages } from "./page-headings.js";
import {
  type PageCoverage,
  type SourcePage,
  assignPagesToBlocks,
  buildBatchedPagesContext,
} from "./source-pages.js";
import { type BookIdentityCard, uniqueBookIdentities } from "./book-identity-card.js";
import { getExternalBookIdentity } from "./book-identity.service.js";
import { runWithConcurrency } from "../../utils/concurrency.js";
import { type FailedLink, type SourceContent, readSourceLinkForExam, toFailedLink } from "./source-links.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { errorMessage } from "../../utils/errors.js";

const MAX_EXTRA_CHARS_TOTAL = 12_000;
const MAX_CHARS_PER_WEB_PAGE = 4_000;
const LINKS_READ_AT_ONCE = 3;

export interface AssessmentContext {
  /** Full reference material for the unified prompt (page plan + page text + other sources). */
  text: string;
  /** How well the one-question-per-page rule could be met. */
  coverage: PageCoverage;
  /**
   * Page assigned to each question, in question order. Empty when the
   * assessment has no PDF pages; then `text` is used in one combined prompt.
   */
  assignments: SourcePage[];
  /** Text of the linked web pages, which belongs to no single question. */
  extraText: string;
  /** Links that could not be read, for the instructor. */
  failedLinks: FailedLink[];
  /** Layer-1 book identity cards attached to the selected pages (one per book). */
  bookIdentities?: BookIdentityCard[];
  /** Reference material for these questions only, by their position in the exam. */
  forQuestions(indexes: number[]): string;
}

/**
 * Collects reference material for an assessment. Every page of a linked PDF
 * or Google Doc joins one page
 * pool, and distinct pages are drawn from it at random, within each block's page
 * range, so that each question is written from its own page.
 */
export async function gatherAssessmentContext(
  assessmentId: number,
  blocks: Array<{ questionCount: number; pageFrom?: number | null; pageTo?: number | null }>,
  ephemeralProvider?: EphemeralProviderConfig
): Promise<AssessmentContext> {
  const pagePool: SourcePage[] = [];
  const extraParts: string[] = [];

  // External links stored on the assessment: Drive PDFs join the page pool.
  const [assessmentData] = await db
    .select({ externalLinks: assessments.externalLinks })
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);

  const links = assessmentData?.externalLinks ?? [];
  const contents: Array<SourceContent | null> = links.map(() => null);
  const failures: Array<FailedLink | null> = links.map(() => null);
  await runWithConcurrency(links, LINKS_READ_AT_ONCE, async (url, index) => {
    try {
      contents[index] = await readSourceLinkForExam(url);
    } catch (error) {
      failures[index] = toFailedLink(url, error);
      console.error(`[SourceLinks] Assessment ${assessmentId}, link ${index + 1}:`, errorMessage(error));
    }
  });
  const failedLinks = failures.filter((failure) => failure !== null);

  const externalPageGroups: Array<{ title: string; pages: SourcePage[] }> = [];
  contents.forEach((content, index) => {
    if (content?.type === "text") {
      extraParts.push(`--- Source Link: ${links[index]} ---\n${content.text.slice(0, MAX_CHARS_PER_WEB_PAGE)}`);
    } else if (content) {
      const pages = content.pages.flatMap((text, i) =>
        text ? [{ pageNumber: i + 1, sourceName: content.name, text }] : []
      );
      pagePool.push(...pages);
      externalPageGroups.push({ title: content.name, pages });
    }
  });

  // Layer 1 for external Drive PDFs (no resource row to cache against).
  for (const group of externalPageGroups) {
    const card = await getExternalBookIdentity(group.title, group.pages, ephemeralProvider);
    if (card) {
      for (const page of group.pages) page.bookIdentity = card;
    }
  }

  // Layer 2: deterministic section breadcrumbs + chapter index for every page.
  const annotatedPages = annotateSourcePages(pagePool);

  const { assignments, coverage } = assignPagesToBlocks(
    annotatedPages,
    blocks
  );
  if (coverage.warning) {
    console.warn(`[PageSelection] Assessment ${assessmentId}: ${coverage.warning}`);
  }

  let extraText = "";
  for (const part of extraParts) {
    if (extraText.length >= MAX_EXTRA_CHARS_TOTAL) break;
    extraText += (extraText ? "\n\n" : "") + part;
  }
  extraText = extraText.slice(0, MAX_EXTRA_CHARS_TOTAL);

  const compose = (pagedText: string): string =>
    [pagedText, extraText].filter((part) => part.length > 0).join("\n\n");

  const bookIdentities = uniqueBookIdentities(assignments);

  return {
    text: compose(buildBatchedPagesContext(bookIdentities, assignments)),
    coverage,
    assignments,
    extraText,
    failedLinks,
    bookIdentities,
    forQuestions: (indexes) => {
      const pages = indexes.flatMap((index) => assignments[index] ?? []);
      return compose(buildBatchedPagesContext(uniqueBookIdentities(pages), pages));
    },
  };
}
