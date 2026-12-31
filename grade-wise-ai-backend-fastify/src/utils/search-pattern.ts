/** An `ilike` pattern for text that contains `term`, with `%` and `_` read as ordinary characters. */
export function containsPattern(term: string): string {
  return `%${term.trim().replace(/[\\%_]/g, "\\$&")}%`;
}
