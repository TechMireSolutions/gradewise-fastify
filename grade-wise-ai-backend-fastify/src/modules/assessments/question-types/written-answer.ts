/** What the types have in common that students answer in their own words. */
import { COMBINED_ORDER } from "../prompts/exam-languages.js";
import { rawCorrectAnswer, rawRubricPoints } from "../raw-question.js";
import { asTexts } from "../text-compare.js";
import type { QuestionTypeDefinition } from "./types.js";

export const readWritten: QuestionTypeDefinition["read"] = ({ rawAnswer, ...rest }) => {
  const correctAnswer = String(rawAnswer ?? "").trim();
  return correctAnswer ? { ...rest, correctAnswer } : null;
};

/** A scoring point with its marks at the end, such as "names the cell wall (1 mark)". */
const WITH_MARKS = /[(（][^()（）]*\p{Nd}[^()（）]*[)）]\s*$/u;

/** Models sometimes write the model answer and the scoring points as choices, which students would see. */
export const completeWritten: NonNullable<QuestionTypeDefinition["complete"]> = ({ options, ...question }) => {
  const points = rawRubricPoints(question) ? [] : asTexts(options).filter((option) => WITH_MARKS.test(option));
  return { ...question, ...(points.length > 0 && { rubric_points: points }) };
};

/** Exams written before this was corrected may still have such choices. */
export const hideOptions = (): null => null;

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
