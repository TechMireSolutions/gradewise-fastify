/** The forms of a multiple choice question, beside the plain one. */
import type { LanguageCode } from "../../../constants/languages.js";
import type { ChoiceStyle } from "../../../db/schema.js";
import { shuffled } from "../../../utils/shuffle.js";
import { LANGUAGE_GUIDES } from "../prompts/exam-languages.js";
import { rawQuestionText, type RawQuestion } from "../raw-question.js";
import { asTexts } from "../text-compare.js";
import { parseTrueFalse } from "../true-false.js";
import { assertionChoices, NUMERALS, statementChoice, STATEMENT_SETS } from "./fixed-choices.js";
import { exampleList, REASON, type TypePrompt } from "./types.js";

interface StyleDefinition {
  /** What differs from the prompt of a plain question. */
  prompt: (plain: TypePrompt) => TypePrompt;
  /** Writes the text, choices and answer from the AI's parts. Undefined when they are not complete. */
  build: (question: RawQuestion, language: LanguageCode, size: number, random: () => number) => RawQuestion | undefined;
}

const textOf = (value: unknown): string => String(value ?? "").trim();

const assertionReason: StyleDefinition = {
  prompt: () => ({
    style: "assertion and reason",
    text: "the assertion, one statement",
    rule: 'Two statements on one topic. "question_text" is the assertion and "given_reason" says why it might be so. Each is clearly true or clearly false, and at least one is true. Write only the two statements: the app adds the choices. Spread the questions over these four cases: both true and the reason explains the assertion, both true but it does not explain it, only the assertion true, only the reason true.',
    fields: (write) => ({ given_reason: write("the reason, one statement") }),
    shared: {
      ...REASON,
      assertion_is_true: "<true or false>",
      reason_is_true: "<true or false>",
      reason_explains_assertion: "<true or false>",
    },
  }),

  build: (question, language) => {
    const assertion = textOf(rawQuestionText(question));
    const reason = textOf(question["given_reason"]);
    const isAssertionTrue = parseTrueFalse(question["assertion_is_true"]);
    const isReasonTrue = parseTrueFalse(question["reason_is_true"]);
    const isExplained = parseTrueFalse(question["reason_explains_assertion"]);
    if (!assertion || !reason || isAssertionTrue === null || isReasonTrue === null) return undefined;
    // None of the four choices says that both are false.
    if (!isAssertionTrue && !isReasonTrue) return undefined;
    if (isAssertionTrue && isReasonTrue && isExplained === null) return undefined;
    const place = !isReasonTrue ? 2 : !isAssertionTrue ? 3 : isExplained ? 0 : 1;
    const options = assertionChoices(language);
    const words = LANGUAGE_GUIDES[language];
    return {
      question_text: `${words.assertion}: ${assertion}\n${words.reason}: ${reason}`,
      options,
      correct_answer: options[place],
    };
  },
};

/** The places of the true statements, from replies such as [1, 3] or ["I", "III"]. */
const readPlaces = (value: unknown): number[] =>
  asTexts(value).map((item) => {
    const numeral = (NUMERALS as readonly string[]).indexOf(item.trim().toUpperCase());
    return numeral >= 0 ? numeral : Number(item) - 1;
  });

const statements: StyleDefinition = {
  prompt: (plain) => ({
    style: "with three statements",
    size: plain.size,
    text: "question such as: which of these statements about ... are correct?",
    rule: 'Three separate "statements" on one topic, each clearly true or clearly false, and none gives away another. At least one is true: vary how many and which. "true_statements" holds their numbers. Put no numbers in front, and do not repeat the statements in "question_text". The app adds the options.',
    fields: (write) => ({ statements: exampleList(NUMERALS.length, (n) => write(`statement ${n}`)) }),
    shared: { ...REASON, true_statements: ["<number from 1 to 3>"] },
  }),

  build: (question, language, size, random) => {
    const lead = textOf(rawQuestionText(question));
    const list = asTexts(question["statements"]).map((item) => item.trim());
    const places = new Set(readPlaces(question["true_statements"]));
    const correct = STATEMENT_SETS.find((set) => set.length === places.size && set.every((place) => places.has(place)));
    if (!lead || !correct || list.length !== NUMERALS.length || !list.every(Boolean)) return undefined;
    const wrong = shuffled(STATEMENT_SETS.filter((set) => set !== correct), random).slice(0, size - 1);
    return {
      question_text: [lead, ...list.map((item, index) => `${NUMERALS[index]}. ${item}`)].join("\n"),
      options: STATEMENT_SETS.filter((set) => set === correct || wrong.includes(set)).map((set) => statementChoice(language, set)),
      correct_answer: statementChoice(language, correct),
    };
  },
};

const scenario: StyleDefinition = {
  prompt: (plain) => ({
    ...plain,
    style: "about a situation",
    text: "question about the situation",
    rule: `"scenario" describes a realistic situation in 2 to 4 sentences. The question needs both the situation and knowledge of the subject, and does not repeat the situation. ${plain.rule}`,
    fields: (write, language) => ({ scenario: write("situation of 2 to 4 sentences"), ...plain.fields(write, language) }),
  }),

  build: ({ scenario: situation, ...question }) => {
    const text = textOf(rawQuestionText(question));
    // Without one of its own, the situation stands in the question already.
    return text ? { ...question, question_text: [textOf(situation), text].filter(Boolean).join("\n\n") } : undefined;
  },
};

export const CHOICE_STYLE_DEFINITIONS: Record<Exclude<ChoiceStyle, "standard">, StyleDefinition> = {
  assertion_reason: assertionReason,
  statements,
  scenario,
};
