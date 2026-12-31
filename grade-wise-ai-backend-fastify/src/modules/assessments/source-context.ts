/** Collects the reference material behind an assessment's source links. */
import { db } from "../../db/index.js";
import { assessments } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import { annotateSourcePages } from "./page-headings.js";
import { type PageCoverage, type SourcePage, assignPagesToBlocks } from "./source-pages.js";
import { splitWebPage } from "./content-chunks.js";
import { getExternalBookIdentity } from "./book-identity.service.js";
import { runWithConcurrency } from "../../utils/concurrency.js";
import { type FailedLink, type SourceContent, readSourceLinkForExam, toFailedLink } from "./source-links.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { errorMessage } from "../../utils/errors.js";

const LINKS_READ_AT_ONCE = 3;

export interface AssessmentContext {
  /** How well the content covers the questions. */
  coverage: PageCoverage;
  /** The part of a page each question is written from, in question order. Empty without readable links. */
  assignments: SourcePage[];
  /** Links that could not be read, for the instructor. */
  failedLinks: FailedLink[];
}

/** The pages of one link, with their headings and the book they belong to. */
async function toSourcePages(content: SourceContent, ephemeralProvider?: EphemeralProviderConfig): Promise<SourcePage[]> {
  if (content.type === "text") return annotateSourcePages(splitWebPage(content.name, content.text));
  // Contents pages and repeated headers say most about a book, so these are read before the cleaning.
  const pages = content.pages.flatMap((text, i) => (text ? [{ pageNumber: i + 1, sourceName: content.name, text }] : []));
  const card = await getExternalBookIdentity(content.name, pages, ephemeralProvider);
  return annotateSourcePages(pages).map((page) => ({
    ...page,
    text: content.cleanPages[page.pageNumber - 1] ?? "",
    ...(card && { bookIdentity: card }),
  }));
}

/**
 * Collects reference material for an assessment. The pages of every linked PDF
 * and the parts of every web page join one pool, and distinct ones are drawn
 * from it at random, within each block's page range.
 */
export async function gatherAssessmentContext(
  assessmentId: number,
  blocks: Array<{ questionCount: number; pageFrom?: number | null; pageTo?: number | null }>,
  ephemeralProvider?: EphemeralProviderConfig
): Promise<AssessmentContext> {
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

  const sources = await Promise.all(contents.map((content) => (content ? toSourcePages(content, ephemeralProvider) : [])));
  const { assignments, coverage } = assignPagesToBlocks(sources.flat(), blocks);
  if (coverage.warning) {
    console.warn(`[PageSelection] Assessment ${assessmentId}: ${coverage.warning}`);
  }

  return { coverage, assignments, failedLinks };
}
