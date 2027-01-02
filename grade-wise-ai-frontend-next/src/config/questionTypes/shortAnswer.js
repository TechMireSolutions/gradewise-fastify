export const shortAnswer = {
  settingsName: "shortAnswer",
  aliases: ["essay"],
  label: "Short Answer",
  shortLabel: "Short",
  description: "Conceptual answers evaluated semantically",
  barClass: "bg-series-2",
  defaults: { count: 3, seconds: 120, marks: 2 },
  suggestions: [
    "Ask for reasons, not definitions.",
    "Base each question on a short case study.",
    "Make each answer possible in two or three sentences.",
  ],
  info: {
    text: "Questions answered in 1 to 3 sentences, which the AI marks.",
  },
  marking: {
    setting: "criteria",
    default: [{ key: "facts", weight: 50 }, { key: "explanation", weight: 30 }, { key: "terms", weight: 20 }],
  },
  isMarkedByAi: () => true,
  getNotes: ({ marking }, penalty, text) => (marking?.criteria ? [] : [text.modelAnswer]),
  isTypedAnswer: true,
  paper: "lines",
};
