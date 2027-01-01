import { rawQuestionText } from "../raw-question.js";
import { REASON, type QuestionTypeDefinition } from "./types.js";
import { combineWritten, readWritten } from "./written-answer.js";

export const fillInTheBlank = {
  settingsName: "fillBlank",
  defaults: { seconds: 45, marks: 1 },
  paper: "gap",
  marking: "acceptsSameMeaning",
  isWritten: true,

  prompt: {
    text: "sentence with _______",
    rule: 'One blank, marked _______. Only one word or short phrase fits it, and the sentence does not give it away. "correct_answer" is only that word or phrase.',
    fields: (_block, write) => ({ ...REASON, correct_answer: write("the missing word or phrase") }),
  },

  read: readWritten,
  combine: combineWritten,

  hasAskedSize: (question, { marking }) => {
    const blanks = String(rawQuestionText(question) ?? "").match(/_{2,}/g)?.length ?? 0;
    // Several blanks have several answers, which only the AI could compare with the key.
    return marking?.acceptsSameMeaning === false ? blanks === 1 : blanks > 0;
  },
} as const satisfies QuestionTypeDefinition;
