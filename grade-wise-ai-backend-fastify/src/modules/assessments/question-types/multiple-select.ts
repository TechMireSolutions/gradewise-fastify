import { QUESTION_BLOCK_DEFAULTS } from "../../../constants/question-blocks.js";
import { shuffled } from "../../../utils/shuffle.js";
import { rawCorrectAnswer, type RawQuestion } from "../raw-question.js";
import { areDifferent, asTexts, readTextList, toPlainWords } from "../text-compare.js";
import { combineLists, hasEqualLists, listWithTextKey } from "./list-answer.js";
import { REASON, type QuestionBlockLike, type QuestionTypeDefinition } from "./types.js";

/** Fewer would leave too little to weigh up. */
const MIN_OPTIONS = 4;
const optionCount = (block: QuestionBlockLike): number =>
  Math.max(MIN_OPTIONS, block.numOptions ?? QUESTION_BLOCK_DEFAULTS.numOptions);

const toTexts = (value: unknown): string[] => asTexts(value).map((text) => text.trim()).filter(Boolean);

const readChoices = (value: unknown): Set<string> =>
  new Set((readTextList(value) ?? []).map(toPlainWords).filter(Boolean));

/** What is chosen rightly minus what is chosen wrongly, so that choosing everything earns nothing. */
const countRight: NonNullable<QuestionTypeDefinition["countRight"]> = (correctAnswer, answer, options) => {
  const key = readChoices(correctAnswer);
  const chosen = readChoices(answer);
  if (key.size === 0 || chosen.size === 0) return null;
  const right = [...chosen].filter((choice) => key.has(choice)).length;
  const wrongOnes = Math.max(1, (options?.length ?? 2 * key.size) - key.size);
  return { right, total: key.size, share: Math.max(0, right / key.size - (chosen.size - right) / wrongOnes) };
};

export const multipleSelect = {
  settingsName: "multipleSelect",
  defaults: { seconds: 90, marks: 2 },
  paper: "checkboxes",
  marking: "partial",
  minOptions: MIN_OPTIONS,

  prompt: (block) => {
    const count = optionCount(block);
    return {
      size: `exactly ${count} options in all, 2 to ${count - 1} of them correct`,
      text: "question with several right answers",
      rule: 'Students choose every correct option, and are not told how many there are: never say it. An expert would call each of "correct_options" right and each of "wrong_options" wrong. Vary how many are correct. Wrong options are believable mistakes on the same topic, alike in length and form. All options differ, without letters or numbers in front, and none speaks of the others.',
      fields: (write) => ({
        ...REASON,
        correct_options: [write("correct option"), write("correct option, and more if there are more")],
        wrong_options: [write("wrong option"), write(`wrong option, until there are ${count} options in all`)],
      }),
    };
  },

  complete: (question, _block, _language, random) => {
    const { correct_options: correctOnes, wrong_options: wrongOnes, ...kept } = question;
    const correct = toTexts(correctOnes);
    return { ...kept, options: shuffled([...correct, ...toTexts(wrongOnes)], random), correct_answer: correct };
  },

  read: ({ rawAnswer, options, ...rest }) => {
    const correct = readTextList(rawAnswer) ?? [];
    if (!options || correct.length === 0 || correct.length >= options.length) return null;
    if (new Set(options.map(toPlainWords)).size < options.length || !correct.every((text) => options.includes(text))) return null;
    return { ...rest, options, correctAnswer: JSON.stringify(correct) };
  },

  hasAskedSize: (question: RawQuestion, block) => {
    const options = asTexts(question["options"]);
    return options.length === optionCount(block) && areDifferent(options) && asTexts(rawCorrectAnswer(question)).length > 1;
  },

  hasAgreedKey: hasEqualLists,
  combine: combineLists,
  list: listWithTextKey,

  countRight,
  isRight: (correctAnswer, answer) => countRight(correctAnswer, answer)?.share === 1,
  isBlank: (answer) => readTextList(answer)?.every((text) => !text) ?? false,
} as const satisfies QuestionTypeDefinition;
