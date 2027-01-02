import { describe, expect, it } from "vitest";
import { finishQuestion, isAsAsked, isUsable, matchReplies } from "./question-checks.js";

const block = (questionType: string, extra = {}) => ({ questionType, questionCount: 1, ...extra });
const request = (index: number, questionType = "short_answer") => ({ index, place: index, block: block(questionType) });

describe("matchReplies", () => {
  const reply = (id: unknown, question_type = "short_answer") => ({ id, question_type });

  it("goes by the number, in any order", () => {
    const [one, three] = [reply("Q1"), reply(3)];
    expect(matchReplies([three, one], [request(0), request(1), request(2)])).toEqual([one, null, three]);
  });

  it("goes by type when the numbers are missing or unknown", () => {
    const [a, b] = [reply(undefined, "multiple_choice"), reply("Q99", "Short Answer")];
    const requests = [request(0, "multiple_choice"), request(1, "multiple_choice"), request(2)];
    expect(matchReplies([a, b], requests)).toEqual([a, null, b]);
  });

  it("rejects a question of another type", () => {
    expect(matchReplies([reply("Q1", "matching")], [request(0)])).toEqual([null]);
  });
});

describe("isAsAsked", () => {
  const mcq = (options: string[], question_text = "Which one?") => ({ question_text, options, correct_answer: options[0] });
  const four = block("multiple_choice", { numOptions: 4 });

  it("counts the options and wants them different", () => {
    expect(isAsAsked(mcq(["a", "b", "c", "d"]), four, "en")).toBe(true);
    expect(isAsAsked(mcq(["a", "b", "c"]), four, "en")).toBe(false);
    expect(isAsAsked(mcq(["a", "b", "c", "C."]), four, "en")).toBe(false);
    expect(isAsAsked(mcq(["+", "-", "×", "÷"]), four, "en")).toBe(true);
  });

  it("wants all pairs, and a blank to fill", () => {
    const pairs = (count: number) => ({
      question_text: "Match",
      left_items: Array.from({ length: count }, (_, i) => `l${i}`),
      right_items: Array.from({ length: count }, (_, i) => `r${i}`),
    });
    expect(isAsAsked(pairs(3), block("matching", { leftCount: 3 }), "en")).toBe(true);
    expect(isAsAsked(pairs(2), block("matching", { leftCount: 3 }), "en")).toBe(false);
    expect(isAsAsked({ question_text: "A cell has a _______." }, block("fill_in_the_blank"), "en")).toBe(true);
    const twoBlanks = { question_text: "A ___ has a ___." };
    expect(isAsAsked(twoBlanks, block("fill_in_the_blank"), "en")).toBe(true);
    expect(isAsAsked(twoBlanks, block("fill_in_the_blank", { marking: { acceptsSameMeaning: false } }), "en")).toBe(false);
    expect(isAsAsked({ question_text: "A cell has a" }, block("fill_in_the_blank"), "en")).toBe(false);
  });

  it.each([
    ["ur", "What is a cell?", "اکائی", false],
    ["ur", "خلیہ کیا ہے؟", "The smallest unit of life", false],
    ["ur", "DNA کا مکمل نام کیا ہے؟", "Deoxyribonucleic acid", true],
    ["fa", "x² + 2 = 6", "2", true],
    ["en", "ما هي الخلية؟", "A unit", false],
    ["en", "What does the word قلم mean?", "Pen", true],
  ] as const)("checks the script in %s: %s", (language, question_text, correct_answer, expected) => {
    expect(isAsAsked({ question_text, correct_answer }, block("short_answer"), language)).toBe(expected);
  });

  it("wants every translation when all languages are asked for", () => {
    const translations = { ur: {}, en: {}, ar: {}, fa: {} };
    expect(isAsAsked({ question_text: "Q", translations }, block("short_answer"), "all")).toBe(true);
    expect(isAsAsked({ question_text: "Q", translations: { ur: {} } }, block("short_answer"), "all")).toBe(false);
  });
});

describe("finishQuestion", () => {
  const question = { question_text: "Q", reason: "because", options: ["right", "x", "y", "z"], correct_answer: "right" };

  it("puts the correct option in every place equally often, and keeps the key right", () => {
    const places = [0, 0, 0, 0];
    for (let run = 0; run < 2000; run++) {
      const done = finishQuestion(question, "multiple_choice", "en");
      expect(done["correct_answer"]).toBe("right");
      expect([...(done["options"] as string[])].sort()).toEqual(["right", "x", "y", "z"]);
      places[(done["options"] as string[]).indexOf("right")]! += 1;
    }
    for (const place of places) expect(place).toBeGreaterThan(300);
  });

  it("understands a letter as the key, and removes the letters", () => {
    const done = finishQuestion(
      { ...question, options: ["A) one", "B) two", "C) three"], correct_answer: "B" }, "multiple_choice", "en", () => 0
    );
    expect(done["correct_answer"]).toBe("two");
    expect(done["options"]).not.toEqual(["one", "two", "three"]);
    expect([...(done["options"] as string[])].sort()).toEqual(["one", "three", "two"]);
  });

  it("mixes translations in the same way", () => {
    const own = (code: string) => ({ options: ["right", "x", "y", "z"].map((text) => `${text}-${code}`), correct_answer: `right-${code}` });
    const done = finishQuestion({ ...question, translations: { ur: own("ur"), en: own("en") } }, "multiple_choice", "all");
    const translations = done["translations"] as Record<string, { options: string[]; correct_answer: string }>;
    for (const code of ["ur", "en"]) {
      expect(translations[code]?.options).toEqual((done["options"] as string[]).map((text) => `${text}-${code}`));
      expect(translations[code]?.correct_answer).toBe(`right-${code}`);
    }
  });

  it("leaves choices alone when their order matters or the key is unclear", () => {
    for (const change of [{ options: ["right", "x", "Both A and B"] }, { correct_answer: "none of them" }]) {
      const given = { ...question, ...change };
      expect(finishQuestion(given, "multiple_choice", "en")["options"]).toEqual(given.options);
    }
  });

  it("never keeps the reason, and sets the words for true and false", () => {
    expect(finishQuestion(question, "short_answer", "en")).not.toHaveProperty("reason");
    expect(finishQuestion({ question_text: "S", correct_answer: "درست" }, "true_false", "ur")["options"]).toEqual(["درست", "غلط"]);
  });
});

it("accepts matching columns without a separate key", () => {
  const matching = { question_text: "Match", left_items: ["a", "b"], right_items: ["1", "2"] };
  expect(isUsable(matching, "matching", "en")).toBe(true);
});
