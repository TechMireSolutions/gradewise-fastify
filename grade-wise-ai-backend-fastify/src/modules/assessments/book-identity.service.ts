/**
 * Layer-1 Book Identity generation and caching.
 *
 * A Book Identity Card is generated once per resource from ONLY its table of
 * contents (when detected), first two pages and last two pages. It is stored on
 * `resources.book_identity` together with a content hash so regenerating an
 * assessment (or generating another assessment from the same resource) never
 * calls the LLM again for the book card.
 */
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, resources } from "../../db/index.js";
import {
  generateContent,
  type EphemeralProviderConfig,
} from "../../ai/generate.js";
import {
  buildBookIdentityPrompt,
  normalizeBookIdentityCard,
  parseBookIdentityCard,
  selectBookIdentitySource,
  type BookIdentityCard,
  type SourcePage,
} from "./source-pages.js";

/** The resource fields needed to read/write the cached Book Identity Card. */
export interface BookIdentityResource {
  id: number;
  name: string;
  bookIdentity?: unknown;
  bookIdentityHash?: string | null;
}

/** Deduplicates concurrent generations for the same resource in this process. */
const inFlightResources = new Map<number, Promise<BookIdentityCard | null>>();
/** External Drive PDFs have no resource row; cache their cards in memory. */
const externalCardCache = new Map<string, BookIdentityCard>();
const MAX_EXTERNAL_CARD_CACHE = 50;

/** Content hash used as the cache key for a resource's book identity. */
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
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

/**
 * Returns the cached Book Identity Card for a resource, generating and caching
 * it on first use. A changed content hash invalidates the cache; a legacy
 * cached card without a hash is still reused.
 */
export async function ensureResourceBookIdentity(
  resource: BookIdentityResource,
  pages: SourcePage[],
  ephemeralProvider?: EphemeralProviderConfig
): Promise<BookIdentityCard | null> {
  const cached = normalizeBookIdentityCard(resource.bookIdentity, resource.name);
  const contentHash = hashSourcePages(pages);

  if (cached && (!resource.bookIdentityHash || resource.bookIdentityHash === contentHash)) {
    return cached;
  }

  const pending = inFlightResources.get(resource.id);
  if (pending) return pending;

  const promise = (async (): Promise<BookIdentityCard | null> => {
    const card = await generateBookIdentityCard(resource.name, pages, ephemeralProvider);
    if (!card) return cached;

    try {
      await db
        .update(resources)
        .set({
          bookIdentity: card,
          bookIdentityHash: contentHash,
          updatedAt: new Date(),
        })
        .where(eq(resources.id, resource.id));
    } catch (err) {
      console.warn(
        `[BookIdentity] Could not cache book identity for resource ${resource.id}:`,
        err instanceof Error ? err.message : err
      );
    }
    return card;
  })().finally(() => {
    inFlightResources.delete(resource.id);
  });

  inFlightResources.set(resource.id, promise);
  return promise;
}

/**
 * Book identity for an external Google Drive PDF that has no resource row:
 * generated once per content hash and kept in an in-memory cache.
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
