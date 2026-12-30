/** Keeps letters and digits of every script, so Urdu, Arabic and Persian titles survive. */
export const sanitizeFileName = (fileName) =>
  fileName.replace(/\s+/g, "_").replace(/[^\p{L}\p{M}\p{N}_-]/gu, "");
