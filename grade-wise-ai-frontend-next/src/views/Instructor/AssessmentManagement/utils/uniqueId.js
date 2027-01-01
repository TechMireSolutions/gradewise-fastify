let fallbackCounter = 0;

/** Generates a stable unique key for dynamic form rows (blocks, links and criteria). */
export function createUniqueId(prefix = "item") {
  if (typeof globalThis !== "undefined" && typeof globalThis.crypto?.randomUUID === "function") {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  fallbackCounter += 1;
  return `${prefix}-${Date.now()}-${fallbackCounter}`;
}
