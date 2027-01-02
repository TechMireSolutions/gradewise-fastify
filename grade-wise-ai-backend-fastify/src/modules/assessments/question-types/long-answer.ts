import type { BlockSettings } from "../../../db/schema.js";
import type { QuestionTypeDefinition } from "./types.js";
import { combineWritten, completeWritten, hideOptions, readWritten } from "./written-answer.js";

const DEFAULT_WORD_LIMIT = 300;
const getWordLimit = (settings?: BlockSettings | null): number => settings?.wordLimit ?? DEFAULT_WORD_LIMIT;

export const longAnswer = {
  settingsName: "longAnswer",
  defaults: { seconds: 1800, marks: 10 },
  maxSeconds: 3 * 60 * 60,
  paper: "lines",
  settings: ["wordLimit"],
  marking: "criteria",
  isWritten: true,
  wordLimit: getWordLimit,

  prompt: ({ marking, settings }) => ({
    size: `answered in at most ${getWordLimit(settings)} words`,
    showsMarks: true,
    rule: 'Asks for a structured answer, such as an essay, a discussion, a comparison or a full explanation, that needs most of the words allowed and cannot be answered with one fact. "correct_answer" is an outline of a model answer in at most 100 words: its main points in a good order. "rubric_points" are 3 to 8 separate things to look for, each with its marks, which add up to the marks of the question. Where "Marked on" is given, they are only the facts to look for, without marks.',
    fields: (write) => {
      const point = marking?.criteria?.length ? "fact to look for" : "thing to look for (marks)";
      return {
        correct_answer: write("outline of a model answer"),
        rubric_points: ["first", "second", "third"].map((nth) => write(`${nth} ${point}`)),
      };
    },
  }),

  complete: completeWritten,
  read: readWritten,
  combine: combineWritten,
  toStudentOptions: hideOptions,
} as const satisfies QuestionTypeDefinition;
