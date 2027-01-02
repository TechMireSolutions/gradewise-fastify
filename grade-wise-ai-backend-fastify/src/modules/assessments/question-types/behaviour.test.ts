/**
 * Everything the question types decide, recorded. A change here changes what the AI is told, what
 * students see, their marks or the printed paper: update the snapshot only when that is the intention.
 */
import { createHash } from "node:crypto";
import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../../db/index.js", () => ({ db: {} }));

import type { BlockMarking } from "../../../db/schema.js";
import { generateAnswerKeyDocx, generatePaperDocx } from "../../../utils/docx.js";
import { LABELS, type PaperQuestion, type PhysicalPaperOptions } from "../../../utils/pdf/types.js";
import { buildPaperVersion } from "../../../utils/pdf/versions.js";
import { readNumbers } from "../../config/site-settings.js";
import { buildGradingPayload, collectUngradedOpenEndedItems } from "../../student-assessments/ai-grading.js";
import { studentSafeOptions } from "../../student-assessments/generation.js";
import { deterministicGrade, isOpenEndedQuestion } from "../../student-assessments/local-grading.js";
import { toQuestionContent } from "../../student-assessments/question-content.js";
import { combineTranslations } from "../combined-question.js";
import { markingFitsType } from "../marking.js";
import { buildQuestionPrompt } from "../prompts/question-prompt.js";
import type { QuestionBlockLike } from "./types.js";
import { finishQuestion, isAsAsked, isUsable } from "../question-checks.js";
import { normalizeQuestionsForBlocks } from "../question-parsing.js";
import type { RawQuestion } from "../raw-question.js";

const TYPES = ["multiple_choice", "true_false", "fill_in_the_blank", "short_answer", "matching"] as const;
type Type = (typeof TYPES)[number];

const MARKINGS: Record<string, BlockMarking | null> = {
  none: null,
  perPair: { perPair: true },
  allPairs: { perPair: false },
  sameMeaning: { acceptsSameMeaning: true },
  exactWord: { acceptsSameMeaning: false },
  criteria: { criteria: [{ key: "facts", weight: 60 }, { name: "Style", weight: 40, description: "Reads well" }] },
};

const block = (questionType: Type, extra: Partial<QuestionBlockLike> = {}): QuestionBlockLike => ({
  questionType,
  questionCount: 1,
  ...extra,
});

const REPLIES: Record<Type, RawQuestion[]> = {
  multiple_choice: [
    { question_text: "Capital of France?", options: ["Paris", "Rome", "Oslo", "Bern"], reason: "x", correct_answer: "Paris" },
    { question_text: "Capital of France?", options: ["A) Paris", "B) Rome", "C) Oslo", "D) Bern"], correct_answer: "b" },
    { question_text: "Two alike?", options: ["Paris", "paris", "Oslo", "Bern"], correct_answer: "Paris" },
    { question_text: "No key?", options: ["Paris", "Rome", "Oslo"], correct_answer: "Madrid" },
    { question_text: "No options?", correct_answer: "Paris" },
  ],
  true_false: [
    { question_text: "Water is wet.", reason: "x", correct_answer: "True" },
    { questionText: "پانی خشک ہے۔", correct_answer: "غلط" },
    { question_text: "Unclear key.", correct_answer: "maybe" },
  ],
  fill_in_the_blank: [
    { question_text: "Water boils at _______ degrees.", reason: "x", correct_answer: "100" },
    { question_text: "_______ and _______ are primary colours.", correct_answer: "red, blue" },
    { question_text: "No blank here.", correct_answer: "x" },
    { question_text: "No key _______.", correct_answer: "" },
  ],
  short_answer: [
    { question_text: "Why is the sky blue?", correct_answer: "Scattering.", rubric_points: ["- scattering (1)", "blue light (1)", "blue light (1)"] },
    { question_text: "Only a reference?", reference_answer: "This." },
    { question_text: "", correct_answer: "x" },
  ],
  matching: [
    { question_text: "Match.", left_items: ["Cat", "Dog", "Cow"], right_items: ["Meow", "Bark", "Moo"] },
    { question_text: "Match.", left_items: ["Cat", "Dog"], right_items: ["Bark", "Meow"], correct_answer: { Cat: "Meow", Dog: "Bark" } },
    { question_text: "Match.", options: ['{"leftItems":["Cat","Dog"],"rightItems":["Meow","Bark"]}'], correct_answer: '{"Cat":"Meow","Dog":"Bark"}' },
    { question_text: "Match.", left_items: ["Cat"] },
  ],
};

const translated = (own: (code: string) => RawQuestion): RawQuestion => ({
  id: "Q1",
  reason: "x",
  translations: Object.fromEntries(["ur", "en", "ar", "fa"].map((code) => [code, own(code)])),
});
const TRUE_WORDS: Record<string, string> = { ur: "درست", en: "True", ar: "صواب", fa: "صحیح" };
const TRANSLATED: Record<Type, RawQuestion> = {
  multiple_choice: translated((c) => ({ question_text: `${c} text`, options: [`${c}1`, `${c}2`, `${c}3`, `${c}4`], correct_answer: `${c}2` })),
  true_false: translated((c) => ({ question_text: `${c} text`, correct_answer: TRUE_WORDS[c] })),
  fill_in_the_blank: translated((c) => ({ question_text: `${c} _______`, correct_answer: `${c} word` })),
  short_answer: translated((c) => ({ question_text: `${c} text`, correct_answer: `${c} answer`, rubric_points: [`${c} a`, `${c} b`] })),
  matching: translated((c) => ({ question_text: `${c} text`, left_items: [`${c} l1`, `${c} l2`], right_items: [`${c} r1`, `${c} r2`] })),
};

/** [correct answer, answers students give]. */
const GRADED: Record<Type, [string, string[]]> = {
  multiple_choice: ["Paris", ["Paris", " paris ", "Rome", ""]],
  true_false: ["True", ["true", "درست", "false", "maybe", ""]],
  fill_in_the_blank: ["one hundred", ["One  Hundred", "100", ""]],
  short_answer: ["Because of scattering", ["because of scattering", "Scattering", ""]],
  matching: [
    '{"Cat":"Meow","Dog":"Bark","Cow":"Moo"}',
    ['{"Cow":"Moo","Dog":"Bark","Cat":"Meow"}', '{"Cat":"Meow","Dog":"Moo"}', '[["Cat","Moo"]]', "not json", ""],
  ],
};

const question = (questionType: Type, marking: BlockMarking | null) => ({
  id: 1, attemptId: 1, questionOrder: 0, questionType, questionText: "Question?", options: null, rubricPoints: ["a point"],
  correctAnswer: GRADED[questionType][0], positiveMarks: "3", negativeMarks: "0.5", marking, durationPerQuestion: 60, wordLimit: null, passage: null, createdAt: new Date(0),
});

const PAPER: PaperQuestion[] = [
  { questionNumber: 1, questionText: "Q1. Match the sounds (2 marks)", questionType: "matching", leftItems: ["Cat", "Dog", "Cow"], rightItems: ["Meow", "Bark", "Moo"], correctAnswer: '{"Cat":"Meow","Dog":"Bark","Cow":"Moo"}', marks: 3 },
  { questionNumber: 2, questionText: "Why?", questionType: "short_answer", correctAnswer: "Because.", marks: 5 },
  { questionNumber: 3, questionText: "Water boils at 100.", questionType: "fill_in_the_blank", correctAnswer: "100", marks: 1 },
  { questionNumber: 4, questionText: "Water is wet.", questionType: "true_false", options: ["True", "False"], correctAnswer: "true", marks: 1 },
  { questionNumber: 5, questionText: "Capital of France?", questionType: "multiple_choice", options: ["Paris", "Rome", "Oslo", "Bern"], correctAnswer: "Paris", marks: 1 },
  { questionNumber: 6, questionText: "Capital of Italy?", questionType: "multiple_choice", options: ["A) Paris", "B) Rome", "C) Oslo", "D) Bern"], correctAnswer: "B", marks: 1 },
];

describe.each(TYPES)("%s", (type) => {
  it("tells the AI the same", () => {
    const prompts = ["en", "ur", "all"].map((language) =>
      buildQuestionPrompt({
        title: "Exam",
        language,
        requests: [
          { index: 0, place: 0, block: block(type, { difficulty: "hard", numOptions: 5, leftCount: 3 }) },
          { index: 1, place: 1, block: block(type, { positiveMarks: 4, marking: type === "short_answer" ? MARKINGS["criteria"] : null }) },
        ],
      }).prompt
    );
    expect(prompts).toMatchSnapshot();
  });

  it("reads and checks replies the same", () => {
    const results = REPLIES[type].map((reply) => ({
      isUsable: isUsable(reply, type, "en"),
      isAsAsked: isAsAsked(reply, block(type, { leftCount: 3, marking: type === "fill_in_the_blank" ? MARKINGS["exactWord"] : null }), "en"),
      finished: finishQuestion(reply, type, "en", () => 0.3),
      content: toQuestionContent(reply, type),
      listed: normalizeQuestionsForBlocks([reply, null], [block(type, { questionCount: 2 })]),
    }));
    expect(results).toMatchSnapshot();
  });

  it("combines four languages the same", () => {
    const combined = combineTranslations(TRANSLATED[type], type);
    expect({
      combined,
      isAsAsked: isAsAsked(combined, block(type, { leftCount: 2 }), "all"),
      finished: finishQuestion(combined, type, "all", () => 0.3),
      listed: normalizeQuestionsForBlocks([combined], [block(type)]),
    }).toMatchSnapshot();
  });

  it("marks the same", () => {
    const results = Object.entries(MARKINGS).map(([name, marking]) => {
      const asked = question(type, marking);
      return {
        name,
        fits: markingFitsType(marking, type),
        isOpenEnded: isOpenEndedQuestion(asked),
        grades: GRADED[type][1].map((answer) => [answer, deterministicGrade(asked, answer)]),
        forAi: buildGradingPayload(GRADED[type][1].flatMap((answer) => collectUngradedOpenEndedItems([asked], new Map([[1, answer]])))),
      };
    });
    expect(results).toMatchSnapshot();
  });

  it("shows students the same before they submit", () => {
    const contents = REPLIES[type].map((reply) => toQuestionContent(reply, type));
    expect(contents.map((content) => content && studentSafeOptions({ questionType: type, ...content }))).toMatchSnapshot();
  });
});

describe("papers", () => {
  it.each(["en", "ur"])("prints the same in %s", (language) => {
    expect([0, 1, 2].map((version) => buildPaperVersion(PAPER, version, LABELS[language]!, { multiple_choice: 1 }))).toMatchSnapshot();
  });

  it("writes the same Word files", async () => {
    const options: PhysicalPaperOptions = {
      instituteName: "City School", teacherName: "Teacher", subjectName: "Physics", paperDate: "2026-10-20", paperDuration: "1 Hour",
      totalMarks: 12, pageSize: "A4", versionCount: 2, questions: PAPER,
    };
    const files = await Promise.all([generatePaperDocx(options), generateAnswerKeyDocx(options)]);
    const hashes = files.map(({ file }) =>
      createHash("sha256").update(strFromU8(unzipSync(new Uint8Array(file))["word/document.xml"]!)).digest("hex")
    );
    expect(hashes).toMatchSnapshot();
  });
});

it("starts new assessments with the same numbers", () => {
  expect(readNumbers({}, "exams")).toMatchSnapshot();
});
