/** Questions answered with one number. The unit stands beside the answer, and is stored as the only option. */
import type { NumberMargin } from "../../../db/schema.js";
import { isRecord } from "../../../ai/parse-json.js";
import { calculate, isResultOf, readNumber } from "../numbers.js";
import { COMBINED_ORDER } from "../prompts/exam-languages.js";
import { rawCorrectAnswer, type RawQuestion } from "../raw-question.js";
import { asTexts } from "../text-compare.js";
import { listWithTextKey } from "./list-answer.js";
import { REASON, type QuestionTypeDefinition } from "./types.js";

const readUnit = (question: RawQuestion): string => asTexts(question["options"])[0]?.trim() ?? "";

function getAllowedError(expected: number, margin: NumberMargin | undefined): number {
  // Two ways to write one number can differ in the last digit that a computer keeps.
  const noise = Math.abs(expected) * 1e-9;
  if (margin?.kind === "amount") return margin.value + noise;
  if (margin?.kind === "percent") return (Math.abs(expected) * margin.value) / 100 + noise;
  return noise;
}

export const numerical = {
  settingsName: "numerical",
  defaults: { seconds: 120, marks: 2 },
  paper: "number",
  marking: "margin",

  prompt: () => ({
    text: "question that gives every value needed and names the unit",
    rule: 'The answer is one number. The question gives every value needed, names the unit wanted, and says how to round if the result is not exact. "calculation" works out the answer with numbers only, using + - * / ^ ( ) sqrt() pi sin() cos() tan() of degrees, ln() and log10(), without units, letters or "=": the app recalculates it. "correct_answer" is only its result, such as 12.5 or 1.6e-19, with at least three digits unless it is exact. "unit" is empty when there is none.',
    fields: (write) => ({ unit: write("unit, such as m/s") }),
    shared: { ...REASON, calculation: "<calculation, such as 0.5*9.8*2^2>", correct_answer: "<number>" },
  }),

  complete: (question) => {
    const { calculation, unit, options: _options, ...kept } = question;
    const stated = readNumber(rawCorrectAnswer(question));
    const calculated = calculate(calculation);
    // A wrong key would mark every student wrong. Without its text the question is asked for again.
    if (stated === null || calculated === null || !isResultOf(stated, calculated)) return {};
    const shownUnit = String(unit ?? "").trim();
    return { ...kept, correct_answer: String(stated), ...(shownUnit && { options: [shownUnit] }) };
  },

  read: ({ rawAnswer, options: _options, ...rest }, question) => {
    const value = readNumber(rawAnswer);
    const unit = readUnit(question);
    return value === null ? null : { ...rest, options: unit ? [unit] : null, correctAnswer: String(value) };
  },

  hasAgreedKey: ({ translations }) =>
    new Set(Object.values(isRecord(translations) ? translations : {}).map((own) => (isRecord(own) ? rawCorrectAnswer(own) : null))).size === 1,

  combine: ({ own, lists }) => {
    const units = new Set(COMBINED_ORDER.map((code) => readUnit(own(code))));
    // A unit that all languages write alike is shown once.
    const options = units.size === 1 ? [...units].filter(Boolean) : lists((question) => question["options"]);
    return { correct_answer: rawCorrectAnswer(own("en")), ...(options.length > 0 && { options }) };
  },

  list: listWithTextKey,

  isRight: (correctAnswer, answer, marking) => {
    const expected = readNumber(correctAnswer);
    const given = readNumber(answer);
    return expected !== null && given !== null && Math.abs(given - expected) <= getAllowedError(expected, marking?.margin);
  },
  isKeyReadable: (correctAnswer) => readNumber(correctAnswer) !== null,
} as const satisfies QuestionTypeDefinition;
