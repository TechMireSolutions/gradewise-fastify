/**
 * Layer-1 Book Identity generation and caching.
 *
 * A Book Identity Card is generated from ONLY the table of contents (when
 * detected), first two pages and last two pages of an external Drive PDF. Cards
 * are kept by content hash, in memory and in Redis, so that the API, the worker
 * and a restarted app do not pay for the same book again.
 */
import crypto from "node:crypto";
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
} from "./book-identity-card.js";
import { TtlPromiseCache } from "./preview-cache.js";
import type { SourcePage } from "./source-pages.js";
import { getRedis } from "../../lib/redis.js";
import { errorMessage } from "../../utils/errors.js";

const CARD_TTL_MS = 30 * 24 * 60 * 60_000;
const RETRY_AFTER_MS = 10 * 60_000;
const MAX_CARDS = 50;

const cards = new TtlPromiseCache<BookIdentityCard | null>({ ttlMs: CARD_TTL_MS, maxEntries: MAX_CARDS });
/** Books that just failed. Exams go on without a card instead of paying for another try each time. */
const failures = new TtlPromiseCache<null>({ ttlMs: RETRY_AFTER_MS, maxEntries: MAX_CARDS });

const redisKey = (hash: string): string => `book-card:${hash}`;

async function readStoredCard(hash: string): Promise<BookIdentityCard | null> {
  try {
    const stored = await getRedis()?.get(redisKey(hash));
    return stored ? normalizeBookIdentityCard(JSON.parse(stored)) : null;
  } catch {
    return null; // Redis is only a saving, never a condition.
  }
}

async function storeCard(hash: string, card: BookIdentityCard): Promise<void> {
  try {
    await getRedis()?.set(redisKey(hash), JSON.stringify(card), "PX", CARD_TTL_MS);
  } catch (err) {
    console.warn("[BookIdentity] The card could not be stored:", errorMessage(err));
  }
}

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

/** Book identity for a linked PDF: written once per content, also when many students start together. */
export async function getExternalBookIdentity(
  title: string,
  pages: SourcePage[],
  ephemeralProvider?: EphemeralProviderConfig
): Promise<BookIdentityCard | null> {
  if (pages.length === 0) return null;
  const hash = hashSourcePages(pages);
  if (failures.has(hash)) return null;

  return cards.getOrCreate(
    hash,
    async () => {
      const stored = await readStoredCard(hash);
      if (stored) return stored;
      const card = await generateBookIdentityCard(title, pages, ephemeralProvider);
      if (card) await storeCard(hash, card);
      else void failures.getOrCreate(hash, async () => null);
      return card;
    },
    (card) => card !== null
  );
}
