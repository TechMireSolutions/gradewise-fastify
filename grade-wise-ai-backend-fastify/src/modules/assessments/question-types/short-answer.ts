import type { QuestionTypeDefinition } from "./types.js";
import { combineWritten, completeWritten, hideOptions, readWritten } from "./written-answer.js";

export const shortAnswer = {
  settingsName: "shortAnswer",
  defaults: { seconds: 120, marks: 2 },
  paper: "lines",
  marking: "criteria",
  isWritten: true,

  prompt: ({ marking }) => ({
    showsMarks: true,
    rule: 'Answered in 1 to 3 sentences. "correct_answer" is a complete model answer. "rubric_points" are 2 to 5 separate things to look for, each with its marks, which add up to the marks of the question. Where "Marked on" is given, they are only the facts to look for, without marks.',
    fields: (write) => {
      const point = marking?.criteria?.length ? "fact to look for" : "thing to look for (marks)";
      return {
        correct_answer: write("model answer of 1 to 3 sentences"),
        rubric_points: ["first", "second"].map((nth) => write(`${nth} ${point}`)),
      };
    },
  }),

  complete: completeWritten,
  read: readWritten,
  combine: combineWritten,
  toStudentOptions: hideOptions,
} as const satisfies QuestionTypeDefinition;
