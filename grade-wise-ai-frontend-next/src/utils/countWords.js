/** Words are what stands between spaces. The backend counts in the same way, and both are tested with its `word-count.cases.json`. */
export const countWords = (text) => String(text ?? "").match(/\S+/g)?.length ?? 0;
