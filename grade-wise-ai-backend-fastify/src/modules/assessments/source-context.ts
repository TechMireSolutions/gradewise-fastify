/** Collects the reference material behind an assessment's source links. */
import { db } from "../../db/index.js";
import { assessments } from "../../db/schema.js";
import { eq } from "drizzle-orm";
import { annotateSourcePages } from "./page-headings.js";
import { type PageCoverage, type PageRange, type SourcePage, assignPagesToBlocks, describePageRange, hasPageRange } from "./source-pages.js";
import { toParagraphs } from "./passage-excerpts.js";
import type { Passage } from "../../db/schema.js";
import { splitWebPage } from "./content-chunks.js";
import type { UnreadReason } from "./page-pictures.js";
import { getExternalBookIdentity } from "./book-identity.service.js";
import { type QuestionFocus, findContentFocus } from "./instruction-focus.js";
import { runWithConcurrency } from "../../utils/concurrency.js";
import type { SourceContent } from "./source-content.js";
import { type FailedLink, toFailedLink } from "./source-failures.js";
import { readSourceLinkForExam } from "./source-links.js";
import { loadStoredSources } from "./source-store.js";
import type { EphemeralProviderConfig } from "../../ai/generate.js";
import { errorMessage } from "../../utils/errors.js";
import { formatRuns } from "../../utils/number-runs.js";

const LINKS_READ_AT_ONCE = 3;

export interface AssessmentContext {
  /** How well the content covers the questions. */
  coverage: PageCoverage;
  /** The part of a page each question is written from, in question order. Empty without readable links. */
  assignments: SourcePage[];
  /** What the instructions ask of each of these questions. */
  focus: QuestionFocus[];
  /** For each passage, the texts it may be taken from. */
  passageTexts: string[][];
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

/** The text of a link for a passage. A page range leaves only its own pages of a PDF, and no web page. */
function readForPassage(content: SourceContent, range: PageRange): string {
  if (content.type === "text") return hasPageRange(range) ? "" : content.text;
  const pages = content.cleanPages.slice((range.pageFrom || 1) - 1, range.pageTo || undefined);
  return toParagraphs(pages.join("\n"));
}

const UNREAD_HINTS: Record<UnreadReason, string> = {
  no_reader: "The AI can read them from pictures, but that needs a Gemini, OpenAI, Claude or Mistral key.",
  failed: "The AI could not read them from pictures just now. Have this source read again in a few minutes.",
  too_many: "These are more than the AI reads from pictures. Link to single chapters instead.",
  not_asked: "",
};

/** Tells the instructor which pages no question can come from, because they have no readable text. */
function describeUnreadPages(content: SourceContent): string[] {
  if (content.type === "text" || content.unreadPages.length === 0) return [];
  const { name, unreadPages, unreadReason = "failed" } = content;
  const count = unreadPages.length;
  return [
    `“${name}”: ${count === 1 ? "page" : "pages"} ${formatRuns(unreadPages)} ${count === 1 ? "is a picture or has" : "are pictures or have"} ` +
      `damaged letters, so no question comes from ${count === 1 ? "it" : "them"}. ${UNREAD_HINTS[unreadReason]}`,
  ];
}

/** A range without readable pages falls back to all content, as it does for question blocks. */
function findPassageTexts(contents: SourceContent[], passages: ReadonlyArray<PageRange & Pick<Passage, "source">>) {
  const warnings: string[] = [];
  const passageTexts = passages.map((passage, index) => {
    if (passage.source === "pasted") return [];
    const read = (range: PageRange) => contents.map((content) => readForPassage(content, range)).filter(Boolean);
    const inRange = read(passage);
    if (inRange.length > 0 || contents.length === 0 || !hasPageRange(passage)) return inRange;
    warnings.push(`Passage ${index + 1}: there is no readable PDF text on ${describePageRange(passage)}, so all of the content is used instead.`);
    return read({});
  });
  return { passageTexts, warnings };
}

/**
 * Collects reference material for an assessment. The pages of every linked PDF
 * and the parts of every web page join one pool, and distinct ones are drawn
 * from it at random, within each block's page range and the topics that the
 * instructions ask for.
 */
export async function gatherAssessmentContext(
  assessmentId: number,
  allBlocks: Array<PageRange & { questionCount: number; passage?: number | null; instructions?: string | null }>,
  ephemeralProvider?: EphemeralProviderConfig,
  passages: ReadonlyArray<PageRange & Pick<Passage, "source">> = []
): Promise<AssessmentContext> {
  const blocks = allBlocks.filter(({ passage }) => passage == null);
  const needsLinks = blocks.length > 0 || passages.some(({ source }) => source !== "pasted");
  // External links stored on the assessment: Drive PDFs join the page pool.
  const [assessmentData] = await db
    .select({ externalLinks: assessments.externalLinks, prompt: assessments.prompt })
    .from(assessments)
    .where(eq(assessments.id, assessmentId))
    .limit(1);

  const links = needsLinks ? (assessmentData?.externalLinks ?? []) : [];
  const stored = links.length > 0 ? await loadStoredSources(assessmentId) : new Map<string, never>();
  const contents: Array<SourceContent | null> = links.map(() => null);
  const failures: Array<FailedLink | null> = links.map(() => null);
  await runWithConcurrency(links, LINKS_READ_AT_ONCE, async (url, index) => {
    const source = stored.get(url);
    if (source) {
      if ("content" in source) contents[index] = source.content;
      else failures[index] = source.failed;
      return;
    }
    // Saved before sources were stored: it is read now.
    try {
      contents[index] = await readSourceLinkForExam(url, ephemeralProvider);
    } catch (error) {
      failures[index] = toFailedLink(url, error);
      console.error(`[SourceLinks] Assessment ${assessmentId}, link ${index + 1}:`, errorMessage(error));
    }
  });
  const failedLinks = failures.filter((failure) => failure !== null);

  const readable = contents.filter((content) => content !== null);
  // Learning about a book costs an AI call, and only questions of their own need it.
  const sources = blocks.length > 0 ? await Promise.all(readable.map((content) => toSourcePages(content, ephemeralProvider))) : [];
  const pages = sources.flat().filter(({ text }) => text.trim());
  const { wishes, questions: focus, warning: focusWarning } = await findContentFocus(pages, blocks, assessmentData?.prompt, ephemeralProvider);
  const { assignments, coverage } = assignPagesToBlocks(pages, blocks, Math.random, wishes);
  const { passageTexts, warnings: passageWarnings } = findPassageTexts(readable, passages);
  const warnings = [...(focusWarning ? [focusWarning] : []), ...passageWarnings, ...readable.flatMap(describeUnreadPages)];
  if (warnings.length > 0) coverage.warning = [coverage.warning, ...warnings].filter(Boolean).join(" ");
  if (coverage.warning) {
    console.warn(`[PageSelection] Assessment ${assessmentId}: ${coverage.warning}`);
  }

  return { coverage, assignments, focus, passageTexts, failedLinks };
}
