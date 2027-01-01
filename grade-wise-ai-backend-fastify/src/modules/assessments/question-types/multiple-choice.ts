import { isRecord } from "../../../ai/parse-json.js";
import { QUESTION_BLOCK_DEFAULTS } from "../../../constants/question-blocks.js";
import { reorderOptions, stripOwnLetters } from "../../../utils/option-order.js";
import { resolveChoiceKey } from "../choice-key.js";
import { COMBINED_ORDER } from "../prompts/exam-languages.js";
import { rawCorrectAnswer, type RawQuestion } from "../raw-question.js";
import { asTexts, toComparable } from "../text-compare.js";
import { CHOICE_STYLE_DEFINITIONS } from "./choice-styles.js";
import { areFixedChoices } from "./fixed-choices.js";
import { exampleList, REASON, type QuestionBlockLike, type QuestionTypeDefinition, type TypePrompt } from "./types.js";

/** An assertion with a reason always has its four fixed choices. */
const optionCount = (block: QuestionBlockLike): number =>
  block.settings?.style === "assertion_reason" ? 4 : (block.numOptions ?? QUESTION_BLOCK_DEFAULTS.numOptions);
const readOptions = (question: RawQuestion): unknown => question["options"];

/** Mixes the choices, since models tend to put the correct one first. */
function mixChoices(question: RawQuestion, random: () => number): RawQuestion {
  const given = question["options"];
  if (!Array.isArray(given) || !given.every((option) => typeof option === "string") || areFixedChoices(given)) return question;
  const correct = given.findIndex((option) => option.trim() === resolveChoiceKey(given, rawCorrectAnswer(question)));
  const options = stripOwnLetters(given.map((option) => option.trim()));
  if (correct < 0 || new Set(options).size < options.length) return question;

  const order = reorderOptions(options, random).map((option) => options.indexOf(option));
  const inOrder = (list: readonly string[]) => order.map((index) => String(list[index]));
  const { translations } = question;
  return {
    ...question,
    options: inOrder(options),
    correct_answer: options[correct],
    ...(isRecord(translations) && {
      translations: Object.fromEntries(
        Object.entries(translations).map(([code, own]) => {
          const list = isRecord(own) ? stripOwnLetters(asTexts(own["options"])) : [];
          if (!isRecord(own) || list.length !== options.length) return [code, own];
          return [code, { ...own, options: inOrder(list), correct_answer: list[correct] }];
        })
      ),
    }),
  };
}

const findStyle = ({ settings }: QuestionBlockLike) =>
  settings?.style && settings.style !== "standard" ? CHOICE_STYLE_DEFINITIONS[settings.style] : undefined;

const describePlain = (block: QuestionBlockLike): TypePrompt => ({
  size: `exactly ${optionCount(block)} options`,
  rule: 'Exactly one option is correct; an expert would call every other one wrong. Wrong options are believable mistakes on the same topic, alike in length and form. All options differ, without letters or numbers in front, and never "all of the above", "none of the above" or "both A and B". "correct_answer" repeats the correct option exactly.',
  fields: (write) => ({
    options: exampleList(optionCount(block), (n) => write(`option ${n}`)),
    ...REASON,
    correct_answer: write("the correct option"),
  }),
});

export const multipleChoice = {
  settingsName: "multipleChoice",
  defaults: { seconds: 60, marks: 1 },
  paper: "choices",
  placeholder: { options: ["Option A", "Option B", "Option C", "Option D"], correctAnswer: "Model answer" },

  settings: ["style"],

  prompt: (block) => {
    const plain = describePlain(block);
    return findStyle(block)?.prompt(plain) ?? plain;
  },

  complete: (question, block, language, random) => {
    const style = findStyle(block);
    // Without its text the question is not usable, and is asked for again.
    return style ? (style.build(question, language, optionCount(block), random) ?? {}) : question;
  },

  read: ({ rawAnswer, options, ...rest }) => {
    if (!options || options.length < 2) return null;
    const correctAnswer = resolveChoiceKey(options, rawAnswer);
    return correctAnswer === null ? null : { ...rest, options, correctAnswer };
  },

  hasAskedSize: (question, block) => {
    const options = asTexts(question["options"]).map(toComparable);
    // Symbols alone, such as "+" and "-", all look empty when compared.
    const isDifferent = new Set(options).size === options.length || options.includes("");
    return options.length === optionCount(block) && isDifferent;
  },

  hasAgreedKey: (question) => resolveChoiceKey(asTexts(question["options"]), rawCorrectAnswer(question)) !== null,

  finish: (question, _language, random) => mixChoices(question, random),

  combine: ({ own, text, lists }) => {
    const options = lists(readOptions);
    const correct = COMBINED_ORDER.map((code) => {
      const list = asTexts(readOptions(own(code))).map((option) => option.trim());
      return list.indexOf(resolveChoiceKey(list, rawCorrectAnswer(own(code))) ?? "");
    });
    // The languages must agree on the answer.
    const isAgreed = correct.every((index) => index === correct[0]);
    return { options, correct_answer: (isAgreed && options[correct[0] ?? -1]) || text(rawCorrectAnswer) };
  },
} as const satisfies QuestionTypeDefinition;
