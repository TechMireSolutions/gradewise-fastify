/**
 * Layer-1 Book Identity generation and caching.
 *
 * A Book Identity Card is generated from ONLY the table of contents (when
 * detected), first two pages and last two pages of an external Drive PDF. Cards
 * are cached in memory by content hash so repeated generation does not call the
 * LLM again for the same book.
 */
import crypto from "node:crypto";
import {
  generateContent,
  type EphemeralProviderConfig,
} from "../../ai/generate.js";
import {
  buildBookIdentityPrompt,
  parseBookIdentityCard,
  selectBookIdentitySource,
  type BookIdentityCard,
} from "./book-identity-card.js";
import type { SourcePage } from "./source-pages.js";
import { errorMessage } from "../../utils/errors.js";

/** Cache book identity cards for external Drive PDFs in memory. */
const externalCardCache = new Map<string, BookIdentityCard>();
const MAX_EXTERNAL_CARD_CACHE = 50;

/** Content hash used as the cache key for an external PDF's book identity. */
export function hashSourcePages(pages: SourcePage[]): string {
  const hash = crypto.createHash("sha256");
  for (const page of pages) {
    hash.update(`${page.pageNumber}\u0000`);
    hash.update(page.text);
    hash.update("\u0000");
  }
  return hash.digest("hex");
}

/**
 * Generates a Book Identity Card from the ToC + first 2 + last 2 pages only.
 * Returns null (without throwing) when the AI call fails or the response is
 * unusable so assessment generation can continue without the card.
 */
export async function generateBookIdentityCard(
  title: string,
  pages: SourcePage[],
  ephemeralProvider?: EphemeralProviderConfig
): Promise<BookIdentityCard | null> {
  const sourcePages = selectBookIdentitySource(pages);
  if (sourcePages.length === 0) return null;

  try {
    const raw = await generateContent(buildBookIdentityPrompt(title, sourcePages), {
      maxOutputTokens: 900,
      temperature: 0.2,
      ephemeralProvider,
    });
    const card = parseBookIdentityCard(raw, title);
    if (!card) {
      console.warn(`[BookIdentity] Could not parse book identity for "${title}"`);
    }
    return card;
  } catch (err) {
    console.warn(
      `[BookIdentity] Generation failed for "${title}":`,
      errorMessage(err)
    );
    return null;
  }
}

/**
 * Book identity for an external Google Drive PDF: generated once per content
 * hash and kept in an in-memory cache.
 */
export async function getExternalBookIdentity(
  title: string,
  pages: SourcePage[],
  ephemeralProvider?: EphemeralProviderConfig
): Promise<BookIdentityCard | null> {
  if (pages.length === 0) return null;

  const key = hashSourcePages(pages);
  const cached = externalCardCache.get(key);
  if (cached) return cached;

  const card = await generateBookIdentityCard(title, pages, ephemeralProvider);
  if (card) {
    if (externalCardCache.size >= MAX_EXTERNAL_CARD_CACHE) {
      const oldest = externalCardCache.keys().next().value;
      if (oldest !== undefined) externalCardCache.delete(oldest);
    }
    externalCardCache.set(key, card);
  }
  return card;
}
