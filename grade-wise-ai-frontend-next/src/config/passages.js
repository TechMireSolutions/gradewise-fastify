/** Passages: texts that several questions are about. The values and limits are the backend's `passages.schema.ts`. */

export const PASSAGE_SOURCES = [
  {
    value: "pasted",
    label: "I paste the text",
    shortLabel: "Pasted text",
    hint: "Every student reads exactly this text. The app never changes it.",
  },
  {
    value: "excerpt",
    label: "Take it from my links",
    shortLabel: "Excerpt from the links",
    hint: "Each exam gets a part of your links, word for word. Text from a PDF can have missing or joined letters, so paste Quran, Hadith and poetry yourself.",
  },
  {
    value: "ai",
    label: "The AI writes it",
    shortLabel: "Written by AI",
    hint: "Each exam gets a text of its own, with one more AI call for each exam. Look at the preview before students take it.",
  },
];

export const PASSAGE_LIMITS = {
  MAX_PASSAGES: 10,
  MAX_TITLE: 200,
  MAX_TEXT: 20_000,
  MAX_INSTRUCTIONS: 1000,
  MIN_LENGTH: 50,
  MAX_LENGTH: 1000,
  DEFAULT_LENGTH: 250,
};

export const findPassageSource = (value) => PASSAGE_SOURCES.find((source) => source.value === value) ?? PASSAGE_SOURCES[0];

/** Phrases to add to what the AI is told about a passage. */
export const PASSAGE_SUGGESTIONS = [
  "Write it as a short story.",
  "Write it as a news report.",
  "Write it as a dialogue between two people.",
  "Use words that suit students of class 8.",
];
