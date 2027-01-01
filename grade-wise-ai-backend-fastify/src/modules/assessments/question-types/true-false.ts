import { resolveChoiceKey } from "../choice-key.js";
import { COMBINED_ORDER, trueFalseOptions } from "../prompts/exam-languages.js";
import { rawCorrectAnswer } from "../raw-question.js";
import { parseTrueFalse } from "../true-false.js";
import { REASON, type QuestionTypeDefinition } from "./types.js";

export const trueFalse = {
  settingsName: "trueFalse",
  defaults: { seconds: 30, marks: 1 },
  paper: "true_false",
  placeholder: { correctAnswer: "True" },

  prompt: {
    text: "statement",
    rule: "A statement, not a question, that is clearly true or clearly false, never a matter of opinion. Mix true and false ones.",
    fields: (_block, _write, language) => ({
      ...REASON,
      correct_answer: `<${trueFalseOptions(language).map((word) => `"${word}"`).join(" or ")}>`,
    }),
  },

  // Stored canonically so grading never depends on the exam language.
  read: ({ rawAnswer, ...rest }) => {
    const answer = parseTrueFalse(rawAnswer);
    return answer === null ? null : { ...rest, correctAnswer: answer ? "True" : "False" };
  },

  finish: (question, language) => ({ ...question, options: trueFalseOptions(language) }),

  combine: ({ own, text }) => {
    const answers = COMBINED_ORDER.map((code) => {
      const words = trueFalseOptions(code);
      return words.indexOf(resolveChoiceKey(words, rawCorrectAnswer(own(code))) ?? "");
    });
    const agreed = answers.every((index) => index === answers[0]) && trueFalseOptions("all")[answers[0] ?? -1];
    return { correct_answer: agreed || text(rawCorrectAnswer) };
  },

  isRight: (correctAnswer, answer) => {
    const expected = parseTrueFalse(correctAnswer);
    return expected !== null && expected === parseTrueFalse(answer);
  },
  isKeyReadable: (correctAnswer) => parseTrueFalse(correctAnswer) !== null,
} as const satisfies QuestionTypeDefinition;
