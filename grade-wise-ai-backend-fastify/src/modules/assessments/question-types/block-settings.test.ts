import { describe, expect, it } from "vitest";
import type { BlockSettings } from "../../../db/schema.js";
import { seededRandom } from "../../../utils/shuffle.js";
import { studentSafeOptions } from "../../student-assessments/generation.js";
import { toQuestionContent } from "../../student-assessments/question-content.js";
import { combineTranslations } from "../combined-question.js";
import type { PromptLanguage } from "../prompts/exam-languages.js";
import { buildQuestionPrompt } from "../prompts/question-prompt.js";
import { completeQuestion, finishQuestion, isAsAsked, isUsable } from "../question-checks.js";
import type { RawQuestion } from "../raw-question.js";
import type { QuestionBlockLike } from "./types.js";

const blockOf = (questionType: string, settings: BlockSettings, extra: Partial<QuestionBlockLike> = {}): QuestionBlockLike => ({
  questionType,
  questionCount: 1,
  settings,
  ...extra,
});

/** What happens to one AI question, as in `writeQuestions`. */
function receive(question: RawQuestion, block: QuestionBlockLike, language: PromptLanguage = "en", seed = "a") {
  const type = block.questionType;
  const complete = combineTranslations(completeQuestion(question, block, language, seededRandom(seed)), type);
  return {
    isUsable: isUsable(complete, type, language),
    isAsAsked: isAsAsked(complete, block, language),
    question: finishQuestion(complete, type, language, seededRandom(seed)),
  };
}
const contentOf = (question: RawQuestion, block: QuestionBlockLike, language: PromptLanguage = "en", seed = "a") =>
  toQuestionContent(receive(question, block, language, seed).question, block.questionType);

const LANGUAGES = ["en", "ur", "ar", "fa"] as const;
const inAll = (own: RawQuestion) => Object.fromEntries(LANGUAGES.map((code) => [code, own]));

describe("assertion and reason", () => {
  const block = blockOf("multiple_choice", { style: "assertion_reason" }, { numOptions: 6 });
  const reply = (assertion: unknown, reason: unknown, explains: unknown): RawQuestion => ({
    question_text: "Leaves look green.",
    given_reason: "Chlorophyll reflects green light.",
    assertion_is_true: assertion,
    reason_is_true: reason,
    reason_explains_assertion: explains,
  });

  it.each([
    [true, true, true, 0],
    ["true", "true", "false", 1],
    [true, false, false, 2],
    [false, true, null, 3],
  ])("keys assertion %s, reason %s, explains %s", (assertion, reason, explains, place) => {
    const content = contentOf(reply(assertion, reason, explains), block);
    expect(content?.options).toHaveLength(4);
    expect(content?.correctAnswer).toBe(content?.options?.[place]);
    expect(content?.questionText).toBe("Assertion: Leaves look green.\nReason: Chlorophyll reflects green light.");
  });

  it("asks again when both are false or something is missing", () => {
    expect(receive(reply(false, false, false), block).isUsable).toBe(false);
    expect(receive(reply(true, true, undefined), block).isUsable).toBe(false);
    expect(receive({ ...reply(true, true, true), given_reason: " " }, block).isUsable).toBe(false);
  });

  it("writes the same choices in the same order in every exam and language", () => {
    for (const language of LANGUAGES) {
      const orders = ["a", "b", "c"].map((seed) => contentOf(reply(true, true, true), block, language, seed)?.options);
      expect(orders[1]).toEqual(orders[0]);
      expect(orders[2]).toEqual(orders[0]);
    }
    const { question_text, given_reason, ...facts } = reply(true, false, false);
    const all = receive({ ...facts, translations: inAll({ question_text, given_reason }) }, block, "all");
    expect(all).toMatchObject({ isUsable: true, isAsAsked: true });
    expect(all.question["correct_answer"]).toBe((all.question["options"] as string[])[2]);
  });
});

describe("statements", () => {
  const block = blockOf("multiple_choice", { style: "statements" }, { numOptions: 4 });
  const reply = (trueOnes: unknown): RawQuestion => ({
    question_text: "Which of these statements about cells are correct?",
    statements: ["Plants have walls.", "Animals have walls.", "Both have a nucleus."],
    true_statements: trueOnes,
  });

  it("builds the text, the choices and the key", () => {
    for (const seed of ["a", "b", "c", "d"]) {
      const content = contentOf(reply([1, 3]), block, "en", seed);
      expect(content?.questionText).toBe(
        "Which of these statements about cells are correct?\nI. Plants have walls.\nII. Animals have walls.\nIII. Both have a nucleus."
      );
      expect(content?.options).toHaveLength(4);
      expect(new Set(content?.options).size).toBe(4);
      expect(content?.correctAnswer).toBe("I and III only");
      expect(content?.options).toContain("I and III only");
    }
    expect(contentOf(reply(["I", "II", "III"]), block)?.correctAnswer).toBe("I, II and III");
  });

  it.each([[[]], [[4]], [["x"]], [undefined]])("asks again when the true ones are %j", (trueOnes) => {
    expect(receive(reply(trueOnes), block).isUsable).toBe(false);
  });

  it("gives every language the same choices", () => {
    const { true_statements, ...own } = reply([2]);
    const { question, ...checks } = receive({ true_statements, translations: inAll(own) }, block, "all");
    expect(checks).toEqual({ isUsable: true, isAsAsked: true });
    expect(question["options"]).toContain(question["correct_answer"]);
    expect(String(question["correct_answer"])).toContain("II only");
  });
});

describe("scenario", () => {
  it("puts the situation before the question", () => {
    const block = blockOf("multiple_choice", { style: "scenario" }, { numOptions: 3 });
    const own = { scenario: "A plant wilts.", question_text: "What is missing?", options: ["Water", "Air", "Salt"], correct_answer: "Water" };
    expect(contentOf(own, block)).toMatchObject({ questionText: "A plant wilts.\n\nWhat is missing?", correctAnswer: "Water" });
  });
});

describe("several blanks", () => {
  const block = blockOf("fill_in_the_blank", { blanks: 2 });
  const reply = { question_text: "The _______ makes _______.", correct_answer: ["leaf", "sugar"] };

  it("stores one answer for each blank", () => {
    expect(receive(reply, block)).toMatchObject({ isUsable: true, isAsAsked: true });
    expect(contentOf(reply, block)).toMatchObject({ correctAnswer: '["leaf","sugar"]', options: null });
  });

  it("asks again when blanks and answers differ in number, or there are too few", () => {
    expect(receive({ ...reply, correct_answer: ["leaf", "sugar", "air"] }, block).isUsable).toBe(false);
    expect(receive({ question_text: "The _______ is green.", correct_answer: "leaf" }, block)).toMatchObject({ isUsable: true, isAsAsked: false });
  });
});

describe("word bank", () => {
  const block = blockOf("fill_in_the_blank", { blanks: 2, wordBank: true });
  const reply = { question_text: "The _______ makes _______.", correct_answer: ["leaf", "sugar"], extra_words: ["root", "salt"] };

  it("mixes the right words with the extra ones", () => {
    const orders = ["a", "b", "c", "d"].map((seed) => contentOf(reply, block, "en", seed)?.options ?? []);
    for (const words of orders) expect([...words].sort()).toEqual(["leaf", "root", "salt", "sugar"]);
    expect(new Set(orders.map(String)).size).toBeGreaterThan(1);
  });

  it("wants different words", () => {
    expect(receive(reply, block).isAsAsked).toBe(true);
    expect(receive({ ...reply, extra_words: ["Leaf", "salt"] }, block).isAsAsked).toBe(false);
    expect(receive({ ...reply, correct_answer: ["leaf", "leaf"] }, block).isAsAsked).toBe(false);
  });

  it("keeps the words of every language in the same place", () => {
    const { question, ...checks } = receive({ translations: inAll(reply) }, block, "all");
    expect(checks).toEqual({ isUsable: true, isAsAsked: true });
    const translations = question["translations"] as Record<string, { options: string[] }>;
    (question["options"] as string[]).forEach((word, i) => expect(word).toContain(translations["ur"]?.options[i]));
  });
});

describe("extra items in matching", () => {
  const block = blockOf("matching", { extraItems: 2 }, { leftCount: 2, rightCount: 2 });
  const reply = { question_text: "Match", left_items: ["a", "b"], right_items: ["1", "2"], extra_items: ["3", "4"] };

  it("keeps them apart from the pairs, but never for the student", () => {
    expect(receive(reply, block)).toMatchObject({ isUsable: true, isAsAsked: true });
    const content = contentOf(reply, block);
    expect(content?.correctAnswer).toBe('{"a":"1","b":"2"}');
    if (!content) throw new Error("not readable");
    const [shown = ""] = studentSafeOptions({ questionType: "matching", ...content }) ?? [];
    expect(JSON.parse(shown)).toEqual({ leftItems: ["a", "b"], rightItems: ["1", "2", "3", "4"] });
  });

  it("drops one that is also a match, and then asks again", () => {
    expect(receive({ ...reply, extra_items: ["2", "4"] }, block)).toMatchObject({ isUsable: true, isAsAsked: false });
  });

  it("never adds any that were not asked for", () => {
    const plain = blockOf("matching", {}, { leftCount: 2, rightCount: 2 });
    expect(contentOf(reply, plain)?.options).toEqual(['{"leftItems":["a","b"],"rightItems":["1","2"]}']);
  });
});

it("tells the AI the thinking level", () => {
  const promptFor = (extra: Partial<QuestionBlockLike>) => {
    const block = blockOf("short_answer", {}, extra);
    return buildQuestionPrompt({ title: "Cells", requests: [{ index: 0, block }], language: "en" }).prompt;
  };
  expect(promptFor({ thinkingLevel: "application", difficulty: "hard" })).toMatch(/Difficulty: hard\n\s*Thinking level: application \(/);
  expect(promptFor({ difficulty: "hard" })).not.toContain("Thinking level");
});
