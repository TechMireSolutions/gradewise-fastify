import { describe, expect, it } from "vitest";
import { combineTranslations } from "./combined-question.js";
import { finishQuestion, isAsAsked } from "./question-checks.js";

const CODES = ["ur", "en", "ar", "fa"];
const each = (write: (code: string) => object) => ({
  id: "Q1",
  translations: Object.fromEntries(CODES.map((code) => [code, { question_text: `q-${code}`, ...write(code) }])),
});
const inline = (what: string) => `[UR] ${what}-ur | [EN] ${what}-en | [AR] ${what}-ar | [FA] ${what}-fa`;

describe("combineTranslations", () => {
  it("builds the question, options and answer that the preview and paper read", () => {
    const question = combineTranslations(
      each((code) => ({ options: [`a-${code}`, `b-${code}`], correct_answer: `b-${code}` })),
      "multiple_choice"
    );
    expect(question).toMatchObject({
      question_text: "[اردو] q-ur\n[English] q-en\n[العربية] q-ar\n[فارسی] q-fa",
      options: [inline("a"), inline("b")],
      correct_answer: inline("b"),
    });
    const block = { questionType: "multiple_choice", questionCount: 1, numOptions: 2 };
    expect(isAsAsked(question, block, "all")).toBe(true);
    expect(finishQuestion(question, "multiple_choice", "all")["correct_answer"]).toBe(inline("b"));
  });

  it("asks again when the languages mark different options as correct", () => {
    const question = combineTranslations(
      each((code) => ({ options: [`a-${code}`, `b-${code}`], correct_answer: `${code === "fa" ? "a" : "b"}-${code}` })),
      "multiple_choice"
    );
    expect(isAsAsked(question, { questionType: "multiple_choice", questionCount: 1, numOptions: 2 }, "all")).toBe(false);
  });

  it("combines true and false, pairs and scoring points", () => {
    const words: Record<string, string> = { ur: "غلط", en: "False", ar: "خطأ", fa: "غلط" };
    expect(combineTranslations(each((code) => ({ correct_answer: words[code] })), "true_false")["correct_answer"]).toBe(
      "غلط / False / خطأ / غلط"
    );
    expect(
      combineTranslations(each((code) => ({ left_items: [`l-${code}`], right_items: [`r-${code}`] })), "matching")
    ).toMatchObject({ left_items: [inline("l")], right_items: [inline("r")] });
    expect(
      combineTranslations(each((code) => ({ correct_answer: `m-${code}`, rubric_points: [`p-${code}`] })), "short_answer")
    ).toMatchObject({ correct_answer: inline("m"), rubric_points: [inline("p")] });
  });

  it("leaves complete and incomplete questions as they are", () => {
    const complete = { ...each(() => ({})), question_text: "written by the AI" };
    const incomplete = { translations: { ur: { question_text: "q" } } };
    expect(combineTranslations(complete, "short_answer")).toBe(complete);
    expect(combineTranslations(incomplete, "short_answer")).toBe(incomplete);
  });
});
