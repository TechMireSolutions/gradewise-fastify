/**
 * Set on generated paper PDFs when the linked PDF has fewer readable pages
 * than questions (value is URI-encoded). Exposed to the browser via CORS.
 */
export const PAGE_COVERAGE_WARNING_HEADER = "X-Page-Coverage-Warning";

/** URI-encoded characters and formula code that a physical paper could not print. */
export const UNPRINTABLE_TEXT_HEADER = "X-Unprintable-Text";
