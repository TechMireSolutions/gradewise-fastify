import { isRecord } from "../../../ai/parse-json.js";
import { shuffled } from "../../../utils/shuffle.js";
import { reorderLists } from "../list-order.js";
import { rawCorrectAnswer, rawQuestionText, type RawQuestion } from "../raw-question.js";
import { asTexts, toComparable, toPlainWords } from "../text-compare.js";
import {
  exampleList,
  REASON,
  type AnswerPart,
  type Example,
  type QuestionBlockLike,
  type QuestionTypeDefinition,
} from "./types.js";
import { combineWritten, readWritten } from "./written-answer.js";

const blankCount = (block: QuestionBlockLike): number => block.settings?.blanks ?? 1;
/** Enough wrong words that the last blank is still a choice. */
const extraWordCount = (blanks: number): number => (blanks === 1 ? 3 : 2);

const countGaps = (text: unknown): number => String(text ?? "").match(/_{2,}/g)?.length ?? 0;

/** A text in all four languages has the blanks of each, so one language is enough to count them. */
function countAskedGaps(question: RawQuestion): number {
  const { translations } = question;
  const [own] = isRecord(translations) ? Object.values(translations) : [];
  return countGaps(rawQuestionText(isRecord(own) ? own : question));
}

/** The answers of several blanks, which are stored and sent as a JSON list. Null for a single one. */
function readList(value: unknown): string[] | null {
  try {
    const list: unknown = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(list) && list.length > 1 ? list.map((item) => String(item ?? "").trim()) : null;
  } catch {
    return null;
  }
}

/** The answers of an AI reply, one for each blank. */
function readAnswers(question: RawQuestion): string[] {
  const given = rawCorrectAnswer(question);
  const list = Array.isArray(given) ? asTexts(given) : (readList(given) ?? [String(given ?? "")]);
  return list.map((answer) => answer.trim());
}

const toKey = (answers: readonly string[]): string => (answers.length > 1 ? JSON.stringify(answers) : (answers[0] ?? ""));

/** Words to choose from hold every right one, and some more. */
const isWordBank = (words: readonly string[], answers: readonly string[]): boolean =>
  words.length > answers.length && answers.every((answer) => words.includes(answer));

function checkParts(correctAnswer: string, answer: string): AnswerPart[] | null {
  const key = readList(correctAnswer);
  if (!key) return null;
  const given = readList(answer) ?? [answer.trim()];
  return key.map((expected, index) => {
    const own = given[index] ?? "";
    return { expected, result: !own ? "empty" : toPlainWords(own) === toPlainWords(expected) ? "right" : "wrong" };
  });
}

export const fillInTheBlank = {
  settingsName: "fillBlank",
  defaults: { seconds: 45, marks: 1 },
  paper: "gap",
  marking: "acceptsSameMeaning",
  isWritten: true,
  settings: ["blanks", "wordBank"],

  prompt: (block) => {
    const blanks = blankCount(block);
    const extras = block.settings?.wordBank ? extraWordCount(blanks) : 0;
    const extraWords = (write: Example) => extras > 0 && { extra_words: exampleList(extras, (n) => write(`wrong word ${n}`)) };
    const style = extras > 0 ? { style: "with a word bank" } : {};
    const extraRule =
      extras > 0
        ? ' "extra_words" look as if they could fit, but are wrong in every blank. Never write that words are given.'
        : "";
    if (blanks === 1) {
      return {
        ...style,
        ...(extras > 0 && { size: `${extras} extra words` }),
        text: "sentence with _______",
        rule: `One blank, marked _______. Only one word or short phrase fits it, and the sentence does not give it away. "correct_answer" is only that word or phrase.${extraRule}`,
        fields: (write) => ({ ...REASON, correct_answer: write("the missing word or phrase"), ...extraWords(write) }),
      };
    }
    return {
      ...style,
      size: `exactly ${blanks} blanks${extras > 0 ? ` and ${extras} extra words` : ""}`,
      text: `connected text with _______ in exactly ${blanks} places`,
      rule: `Each blank, marked _______, stands for a different word or short phrase. Only one fits it, in that place only, and the text does not give it away. "correct_answer" lists them in the order of the blanks.${extraRule}`,
      fields: (write) => ({
        ...REASON,
        correct_answer: exampleList(blanks, (n) => write(`word of blank ${n}`)),
        ...extraWords(write),
      }),
    };
  },

  complete: (question, block) => {
    const { extra_words: extraWords, options: _options, ...kept } = question;
    if (!block.settings?.wordBank) return kept;
    const answers = readAnswers(question);
    const known = new Set(answers.map(toComparable));
    const extras = asTexts(extraWords)
      .map((word) => word.trim())
      .filter((word) => word && !known.has(toComparable(word)));
    return { ...kept, options: [...answers, ...extras] };
  },

  read: ({ rawAnswer, options, ...rest }, question) => {
    const answers = readAnswers({ ...question, correct_answer: rawAnswer });
    // A list must have one answer for each blank, and none may be missing.
    if (answers.length > 1 && (answers.length !== countGaps(rest.questionText) || !answers.every(Boolean))) return null;
    const words = options?.map((word) => String(word).trim()).filter(Boolean) ?? [];
    return readWritten({ ...rest, options: isWordBank(words, answers) ? words : null, rawAnswer: toKey(answers) }, question);
  },

  hasAskedSize: (question, block) => {
    const gaps = countAskedGaps(question);
    const blanks = blankCount(block);
    const answers = readAnswers(question);
    if (block.settings?.wordBank) {
      const words = asTexts(question["options"]).map(toComparable);
      const wanted = blanks + extraWordCount(blanks);
      if (words.length !== wanted || new Set(words).size !== wanted) return false;
    }
    if (blanks > 1 || block.settings?.wordBank) return gaps === blanks && answers.length === blanks;
    // Several blanks have several answers, which only the AI could compare with the key.
    return block.marking?.acceptsSameMeaning === false ? gaps === 1 : gaps > 0;
  },

  // The words start with the right ones, so they must always be mixed.
  finish: (question, _language, random) =>
    Array.isArray(question["options"])
      ? reorderLists(question, ["options"], shuffled([...question["options"].keys()], random))
      : question,

  combine: (translations) => {
    const answers = translations.lists(rawCorrectAnswer);
    const words = translations.lists((own) => own["options"]);
    return {
      ...combineWritten(translations),
      ...(answers.length > 0 && { correct_answer: answers }),
      ...(words.length > 0 && { options: words }),
    };
  },

  list: (question) => {
    const { options, translations } = question;
    return {
      ...(Array.isArray(options) && { options: options.map(String) }),
      correctAnswer: toKey(readAnswers(question)) || undefined,
      ...(translations && typeof translations === "object" ? { translations: translations as Record<string, unknown> } : {}),
    };
  },

  hasWordBank: (options, correctAnswer) => isWordBank(options, readList(correctAnswer) ?? [correctAnswer]),

  checkParts,
  isRight: (correctAnswer, answer) =>
    checkParts(correctAnswer, answer)?.every(({ result }) => result === "right") ?? false,
} as const satisfies QuestionTypeDefinition;
