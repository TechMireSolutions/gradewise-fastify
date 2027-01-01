/** Multiple select, ordering, categorizing and numerical questions, from the AI's reply to the mark. */
import { describe, expect, it } from "vitest";
import type { BlockMarking } from "../../../db/schema.js";
import { studentSafeOptions } from "../../student-assessments/generation.js";
import { deterministicGrade, isOpenEndedQuestion } from "../../student-assessments/local-grading.js";
import { QuestionBlockSchema } from "../assessments.schema.js";
import { normalizeQuestionsForBlocks } from "../question-parsing.js";
import type { RawQuestion } from "../raw-question.js";
import type { QuestionType } from "./index.js";
import { blockOf, contentOf, inAll, receive } from "./receive.fixture.js";

const SEEDS = ["a", "b", "c", "d", "e", "f"];
const USABLE = { isUsable: true, isAsAsked: true };

const mark = (
  questionType: QuestionType,
  correctAnswer: string,
  answer: unknown,
  marking: BlockMarking | null = { partial: true },
  options: string[] | null = null
) => {
  const question = { questionType, correctAnswer, options, marking, positiveMarks: "3", negativeMarks: "1" };
  expect(isOpenEndedQuestion(question)).toBe(false);
  return deterministicGrade(question, typeof answer === "string" ? answer : JSON.stringify(answer));
};

describe("multiple select", () => {
  const block = blockOf("multiple_select", {}, { numOptions: 5 });
  const reply: RawQuestion = {
    question_text: "Which are metals?", reason: "x", correct_options: ["Iron", "Gold"], wrong_options: ["Sulfur", "Neon", "Iodine"],
  };

  it("mixes the options and keeps the right ones as the key", () => {
    expect(receive(reply, block)).toMatchObject(USABLE);
    const contents = SEEDS.map((seed) => contentOf(reply, block, "en", seed));
    for (const content of contents) {
      expect([...(content?.options ?? [])].sort()).toEqual(["Gold", "Iodine", "Iron", "Neon", "Sulfur"]);
      expect(content?.correctAnswer).toBe('["Iron","Gold"]');
    }
    expect(new Set(contents.map((content) => String(content?.options))).size).toBeGreaterThan(1);
  });

  it("asks again for one right option, no wrong one, another number or two alike", () => {
    expect(receive({ ...reply, correct_options: ["Iron"], wrong_options: ["a", "b", "c", "d"] }, block).isAsAsked).toBe(false);
    expect(receive({ ...reply, correct_options: ["a", "b", "c", "d", "e"], wrong_options: [] }, block).isUsable).toBe(false);
    expect(receive({ ...reply, wrong_options: ["Sulfur"] }, block).isAsAsked).toBe(false);
    expect(receive({ ...reply, wrong_options: ["Sulfur", "Neon", "iron"] }, block).isUsable).toBe(false);
  });

  it("takes wrong choices off right ones, but never below 0", () => {
    const options = ["a", "b", "c", "d", "e"];
    const score = (answer: unknown, marking?: BlockMarking) => mark("multiple_select", '["a","b"]', answer, marking, options);
    expect(score(["b", "a"])).toMatchObject({ score: 3, isCorrect: true });
    expect(score(["a"])).toMatchObject({ score: 1.5, isCorrect: false });
    expect(score(["a", "b", "c"]).score).toBe(2);
    expect(score(["a", "c", "d"]).score).toBe(0);
    expect(score(options)).toMatchObject({ score: 0, isCorrect: false });
    expect(score(["c"]).score).toBe(-1);
    expect(score([]).score).toBe(0);
    expect(score(["a"], { partial: false }).score).toBe(-1);
    expect(score([], { partial: false }).score).toBe(0);
    // Repeating a right choice earns nothing more.
    expect(score(["a", "a", "a"]).score).toBe(1.5);
  });

  it("needs at least four options", () => {
    const accepts = (numOptions: number) => QuestionBlockSchema.safeParse({ questionType: "multiple_select", numOptions }).success;
    expect([3, 4, 6, 7].map(accepts)).toEqual([false, true, true, false]);
  });
});

describe("ordering", () => {
  const block = blockOf("ordering", { items: 4 });
  const reply: RawQuestion = { question_text: "Order the steps.", items_in_order: ["one", "two", "three", "four"] };
  const KEY = '["one","two","three","four"]';

  it("never starts with two items in the right order", () => {
    expect(receive(reply, block)).toMatchObject(USABLE);
    for (const seed of SEEDS) {
      const content = contentOf(reply, block, "en", seed);
      expect(content?.correctAnswer).toBe(KEY);
      const shown = content?.options?.join(" ") ?? "";
      expect(shown).not.toMatch(/one two|two three|three four/);
      expect(shown.split(" ")).toHaveLength(4);
    }
  });

  it("asks again for too few items or two alike", () => {
    expect(receive({ ...reply, items_in_order: ["one", "two", "three"] }, block)).toMatchObject({ isUsable: true, isAsAsked: false });
    expect(receive({ ...reply, items_in_order: ["one", "two", "three", "One"] }, block).isUsable).toBe(false);
    expect(receive({ question_text: "Order." }, block).isUsable).toBe(false);
  });

  it("gives a share for each item followed by the right one", () => {
    const score = (answer: unknown, marking?: BlockMarking) => mark("ordering", KEY, answer, marking);
    expect(score(["one", "two", "three", "four"])).toMatchObject({ score: 3, isCorrect: true });
    expect(score(["four", "one", "two", "three"]).score).toBe(2);
    expect(score(["four", "three", "two", "one"]).score).toBe(-1);
    expect(score("").score).toBe(0);
    expect(score([]).score).toBe(0);
    expect(score(["four", "one", "two", "three"], { partial: false }).score).toBe(-1);
    // Not the items of this question.
    expect(score(["one", "two", "one", "two"]).score).toBe(-1);
  });
});

describe("categorizing", () => {
  const block = blockOf("categorizing", { groups: 2, groupItems: 6 });
  const reply: RawQuestion = {
    question_text: "Sort the animals.", groups: ["Mammals", "Birds"], group_items: [["Cat", "Dog", "Cow", "Bat"], ["Hen", "Owl"]],
  };
  const KEY = '{"Cat":"Mammals","Dog":"Mammals","Hen":"Birds","Owl":"Birds"}';

  it("shows items and groups without saying what belongs together", () => {
    expect(receive(reply, block)).toMatchObject(USABLE);
    const content = contentOf(reply, block);
    if (!content) throw new Error("not readable");
    expect(JSON.parse(content.correctAnswer)).toEqual({ Cat: "Mammals", Dog: "Mammals", Cow: "Mammals", Bat: "Mammals", Hen: "Birds", Owl: "Birds" });
    const [shown = ""] = studentSafeOptions({ questionType: "categorizing", ...content }) ?? [];
    const { leftItems, rightItems, ...rest } = JSON.parse(shown) as Record<string, string[]>;
    expect(rest).toEqual({});
    expect([...leftItems!].sort()).toEqual(["Bat", "Cat", "Cow", "Dog", "Hen", "Owl"]);
    expect([...rightItems!].sort()).toEqual(["Birds", "Mammals"]);
    const orders = SEEDS.map((seed) => contentOf(reply, block, "en", seed)?.options?.[0]);
    expect(new Set(orders).size).toBeGreaterThan(1);
  });

  it("asks again for an empty group, a missing group or an item in two groups", () => {
    expect(receive({ ...reply, group_items: [["Cat", "Dog"], []] }, block).isUsable).toBe(false);
    expect(receive({ ...reply, group_items: [["Cat", "Dog"]] }, block).isUsable).toBe(false);
    expect(receive({ ...reply, group_items: [["Cat", "Dog", "Cow"], ["Hen", "Owl", "cat"]] }, block).isUsable).toBe(false);
    expect(receive({ ...reply, group_items: [["Cat", "Dog"], ["Hen", "Owl"]] }, block)).toMatchObject({ isUsable: true, isAsAsked: false });
  });

  it("gives a share for each item in the right group", () => {
    const score = (answer: unknown, marking?: BlockMarking) => mark("categorizing", KEY, answer, marking);
    expect(score({ Owl: "Birds", Hen: "Birds", Dog: "Mammals", Cat: "Mammals" })).toMatchObject({ score: 3, isCorrect: true });
    expect(score({ Cat: "Mammals", Dog: "Mammals", Hen: "Mammals", Owl: "Mammals" }).score).toBe(1.5);
    expect(score({ Cat: "Birds" }).score).toBe(-1);
    expect(score({}).score).toBe(0);
    expect(score({}, { partial: false }).score).toBe(0);
    expect(score({ Cat: "Mammals" }, { partial: false }).score).toBe(-1);
  });
});

describe("numerical", () => {
  const block = blockOf("numerical", {});
  const reply: RawQuestion = { question_text: "How far does it fall?", unit: "m", calculation: "0.5*9.8*2^2", correct_answer: 19.6 };

  it("keeps the number and its unit, and not the calculation", () => {
    const { question, ...checks } = receive(reply, block);
    expect(checks).toEqual(USABLE);
    expect(question).not.toHaveProperty("calculation");
    expect(contentOf(reply, block)).toMatchObject({ correctAnswer: "19.6", options: ["m"] });
    expect(contentOf({ ...reply, unit: "" }, block)).toMatchObject({ correctAnswer: "19.6", options: null });
  });

  it.each([[20.6], ["about 20"], [""], [undefined]])("asks again when the answer is %j", (answer) => {
    expect(receive({ ...reply, correct_answer: answer }, block).isUsable).toBe(false);
  });

  it("asks again without a calculation it can work out", () => {
    for (const calculation of [undefined, "", "g*h", "process.exit(1)"]) {
      expect(receive({ ...reply, calculation }, block).isUsable).toBe(false);
    }
  });

  it.each<[BlockMarking | null, string, boolean]>([
    [null, "19.6", true],
    [null, "۱۹٫۶", true],
    [null, "1.96 × 10^1", true],
    [null, "19.5", false],
    [{ margin: { kind: "exact" } }, "19.61", false],
    [{ margin: { kind: "amount", value: 0.1 } }, "19.5", true],
    [{ margin: { kind: "amount", value: 0.1 } }, "19.4", false],
    [{ margin: { kind: "percent", value: 1 } }, "19.7", true],
    [{ margin: { kind: "percent", value: 1 } }, "20", false],
    [null, "nineteen", false],
  ])("with %j, %s is right: %s", (marking, answer, isRight) => {
    expect(mark("numerical", "19.6", answer, marking)).toMatchObject({ isCorrect: isRight, score: isRight ? 3 : -1 });
  });

  it("never blames the student for an unreadable key", () => {
    expect(mark("numerical", "many", "5", null).score).toBe(0);
  });
});

describe("in four languages at once", () => {
  it.each<[string, RawQuestion, RawQuestion, ReturnType<typeof blockOf>]>([
    ["multiple select", {}, { question_text: "Q", correct_options: ["a", "b"], wrong_options: ["c", "d"] }, blockOf("multiple_select", {}, { numOptions: 4 })],
    ["ordering", {}, { question_text: "Q", items_in_order: ["a", "b", "c"] }, blockOf("ordering", {})],
    ["categorizing", {}, { question_text: "Q", groups: ["x", "y"], group_items: [["a", "b", "c"], ["d", "e", "f"]] }, blockOf("categorizing", {})],
    ["numerical", { calculation: "6*7", correct_answer: 42 }, { question_text: "Q", unit: "m" }, blockOf("numerical", {})],
  ])("keeps %s in step", (_name, shared, own, block) => {
    const { question, ...checks } = receive({ ...shared, translations: inAll(own) }, block, "all");
    expect(checks).toEqual(USABLE);
    const [listed] = normalizeQuestionsForBlocks([question], [block]) as Array<Record<string, unknown>>;
    const key = JSON.parse(String(listed?.["correct_answer"])) as unknown;
    const shown = JSON.stringify([listed?.["options"], listed?.["left_items"], listed?.["right_items"]]);
    if (typeof key === "number") expect(listed?.["options"]).toEqual(["m"]);
    else for (const text of Object.entries(key as object).flat()) if (!/^\d$/.test(text)) expect(shown).toContain(text);
  });

  it("asks again when the languages disagree", () => {
    const select = (correct: string[], wrong: string[]) => ({ question_text: "Q", correct_options: correct, wrong_options: wrong });
    const translations = { ...inAll(select(["a", "b"], ["c", "d"])), ur: select(["a", "b", "c"], ["d"]) };
    expect(receive({ translations }, blockOf("multiple_select", {}, { numOptions: 4 }), "all").isAsAsked).toBe(false);
  });
});
