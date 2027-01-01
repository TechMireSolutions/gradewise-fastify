/** What the types have in common that students answer in their own words. */
import { COMBINED_ORDER } from "../prompts/exam-languages.js";
import { rawCorrectAnswer, rawRubricPoints } from "../raw-question.js";
import type { QuestionTypeDefinition } from "./types.js";

export const readWritten: QuestionTypeDefinition["read"] = ({ rawAnswer, ...rest }) => {
  const correctAnswer = String(rawAnswer ?? "").trim();
  return correctAnswer ? { ...rest, correctAnswer } : null;
};

export const combineWritten: QuestionTypeDefinition["combine"] = ({ own, text, lists }) => {
  const rubric = lists(rawRubricPoints);
  return {
    correct_answer: text(rawCorrectAnswer),
    ...(rubric.length > 0 && { rubric_points: rubric }),
    // The scoring points are read from the question only.
    translations: Object.fromEntries(
      COMBINED_ORDER.map((code) => {
        const { rubric_points: _points, rubricPoints: _camel, ...rest } = own(code);
        return [code, rest];
      })
    ),
  };
};
