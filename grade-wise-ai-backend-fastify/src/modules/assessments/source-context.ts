/** Collects the reference material behind an assessment's source links. */
import { db } from "../../db/index.js";
import { assessments } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import { isGoogleDriveUrl, fetchGoogleDrivePdf } from "../../utils/google-drive.js";
import { annotateSourcePages } from "./page-headings.js";
import {
  type PageCoverage,
  type SourcePage,
  assignPagesToBlocks,
  buildBatchedPagesContext,
} from "./source-pages.js";
import { type BookIdentityCard, uniqueBookIdentities } from "./book-identity-card.js";
import { getExternalBookIdentity } from "./book-identity.service.js";
import { safeFetchText } from "../../utils/safe-url.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { errorMessage } from "../../utils/errors.js";

const MAX_EXTRA_CHARS_TOTAL = 12_000;

// Scraper function to fetch and clean raw text from external (non-PDF) URLs
async function scrapeExternalLink(url: string): Promise<string> {
  try {
    const response = await safeFetchText(url, {
      timeoutMs: 8000,
      maxBytes: 2_000_000,
      headers: {
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8",
      },
    });

    const html = response.text;
    if (typeof html !== "string") return "";

    // Remove scripts, styles, SVGs, noscripts, navigation, headers, footers, and boilerplate
    let cleanText = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
      .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, " ")
      .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, " ")
      .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, " ")
      .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, " ")
      .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, " ")
      .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&[a-z0-9#]+;/gi, " ")
      .replace(/https?:\/\/[^\s]+/g, " ")
      .replace(/\b[a-f0-9]{24,}\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();

    // Limit single link content to avoid token overflow
    return cleanText.substring(0, 4000);
  } catch (error) {
    console.error(`Failed to scrape link: ${url}`, errorMessage(error));
    return "";
  }
}

interface AssessmentContext {
  /** Full reference material for the unified prompt (page plan + page text + other sources). */
  text: string;
  /** How well the one-question-per-page rule could be met. */
  coverage: PageCoverage;
  /**
   * Page assigned to each question, in question order. Empty when the
   * assessment has no PDF pages; then `text` is used in one combined prompt.
   */
  assignments: SourcePage[];
  /** Layer-1 book identity cards attached to the selected pages (one per book). */
  bookIdentities?: BookIdentityCard[];
  /** Reference material for questions [start, start + count) only (block fallback prompts). */
  forQuestions(start: number, count: number): string;
}

/**
 * Collects reference material for an assessment. Every PDF page (uploaded via
 * Google Drive PDF links or another external link) joins one page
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

  const externalPageGroups: Array<{ title: string; pages: SourcePage[] }> = [];
  if (assessmentData?.externalLinks && Array.isArray(assessmentData.externalLinks)) {
    for (const url of assessmentData.externalLinks) {
      if (typeof url !== "string" || !url.startsWith("http")) continue;
      if (isGoogleDriveUrl(url)) {
        try {
          const { pages, filename } = await fetchGoogleDrivePdf(url);
          const externalPages: SourcePage[] = [];
          pages.forEach((pageText, i) => {
            const text = pageText.trim();
            if (!text) return;
            const page: SourcePage = { pageNumber: i + 1, sourceName: filename, text };
            pagePool.push(page);
            externalPages.push(page);
          });
          if (externalPages.length > 0) {
            externalPageGroups.push({ title: filename, pages: externalPages });
          }
        } catch (error) {
          console.error(`Failed to read Google Drive PDF: ${url}`, errorMessage(error));
        }
        continue;
      }
      const pageText = await scrapeExternalLink(url);
      if (pageText) extraParts.push(`--- Source Link: ${url} ---\n${pageText}`);
    }
  }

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
    bookIdentities,
    forQuestions: (start, count) =>
      compose(
        buildBatchedPagesContext(
          uniqueBookIdentities(assignments.slice(start, start + count)),
          assignments.slice(start, start + count)
        )
      ),
  };
}
