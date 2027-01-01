import { describe, expect, it } from "vitest";
import { assertionChoices } from "../../modules/assessments/question-types/fixed-choices.js";
import { LABELS } from "./types.js";
import { buildPaperVersion, cleanQuestionText } from "./versions.js";

const lbl = LABELS.en!;
const mcq = (questionText: string, options: string[], correctAnswer: string) => ({
  questionNumber: 1,
  questionText,
  questionType: "multiple_choice",
  options,
  correctAnswer,
  marks: 1,
});
const paper = [
  mcq("Unit of force?", ["Newton", "Joule", "Watt", "Pascal"], "Newton"),
  mcq("Largest planet?", ["Mars", "Jupiter", "Venus", "None of the above"], "b"),
  mcq("Which are gases?", ["Helium", "Neon", "Both A and B", "Iron"], "Both A and B"),
  { questionNumber: 4, questionText: "Say why.", questionType: "short_answer", options: ["Option A"], marks: 3 },
];
const questionsOf = (version: number) =>
  buildPaperVersion(paper, version, lbl).flatMap((section) => section.questions);

describe("buildPaperVersion", () => {
  it("keeps the given order in version A", () => {
    expect(questionsOf(0).map((q) => q.text)).toEqual(paper.map((q) => q.questionText));
    expect(questionsOf(0)[0]?.options).toEqual(paper[0]!.options);
  });

  it("gives the same version every time, and a different order from version A", () => {
    for (const version of [1, 2, 3]) {
      expect(questionsOf(version)).toEqual(questionsOf(version));
      expect(questionsOf(version).slice(0, 3)).not.toEqual(questionsOf(0).slice(0, 3));
    }
  });

  it("keys the letter each version prints", () => {
    const answers: Record<string, string> = {
      "Unit of force?": "Newton",
      "Largest planet?": "Jupiter",
      "Which are gases?": "Both A and B",
    };
    for (const version of [0, 1, 2, 3]) {
      for (const question of questionsOf(version).slice(0, 3)) {
        const [letter, text] = question.answer!.split(". ");
        expect(text).toBe(answers[question.text]);
        expect(question.options["ABCD".indexOf(letter!)]).toBe(text);
      }
    }
  });

  it("does not move choices that depend on their place", () => {
    for (const version of [1, 2, 3]) {
      const byText = new Map(questionsOf(version).map((q) => [q.text, q.options]));
      expect(byText.get("Largest planet?")?.at(-1)).toBe("None of the above");
      expect(byText.get("Which are gases?")).toEqual(["Helium", "Neon", "Both A and B", "Iron"]);
    }
  });

  it("counts only the questions to attempt, when all have the same marks", () => {
    const attempt = (wanted: number, questions = paper) =>
      buildPaperVersion(questions, 0, lbl, { multiple_choice: wanted })[0];
    expect(attempt(2)).toMatchObject({ attempt: 2, marks: 2 });
    expect(attempt(2)?.questions).toHaveLength(3);
    expect(attempt(3)).toMatchObject({ attempt: undefined, marks: 3 });
    const uneven = paper.map((question, index) => ({ ...question, marks: index + 1 }));
    expect(attempt(2, uneven)).toMatchObject({ attempt: undefined, marks: 6 });
  });

  it("removes only a number that is not part of the sentence", () => {
    expect(cleanQuestionText("Q1. Why?")).toBe("Why?");
    expect(cleanQuestionText("سوال ۲: کیوں؟ (5 نمبر)")).toBe("کیوں؟");
    expect(cleanQuestionText("Q1 profits rose by how much?")).toBe("Q1 profits rose by how much?");
    expect(cleanQuestionText("3.5 is which kind of number?")).toBe("3.5 is which kind of number?");
  });

  it("never moves the choices of an assertion with a reason", () => {
    const choices = [...assertionChoices("ur")];
    const fixed = [mcq("Assertion: a\nReason: b", choices, choices[2]!)];
    for (const version of [0, 1, 2, 3]) {
      const [question] = buildPaperVersion(fixed, version, lbl).flatMap((section) => section.questions);
      expect(question?.options).toEqual(choices);
      expect(question?.answer).toBe(`C. ${choices[2]}`);
    }
  });

  it("prints a word bank, and lists the answers of several blanks", () => {
    const question = { questionNumber: 1, questionText: "The ____ makes ____.", questionType: "fill_in_the_blank", marks: 2 };
    const print = (extra: object) => buildPaperVersion([{ ...question, ...extra }], 1, lbl)[0]?.questions[0];
    const options = ["salt", "leaf", "sugar", "root"];
    expect(print({ options, correctAnswer: '["leaf","sugar"]' })).toMatchObject({ wordBank: options, answer: "leaf | sugar", options: [] });
    expect(print({ correctAnswer: "leaf" })).not.toHaveProperty("wordBank");
  });

  it("adds a blank only where there is none", () => {
    const textOf = (questionText: string) =>
      buildPaperVersion([{ questionNumber: 1, questionText, questionType: "fill_in_the_blank", marks: 1 }], 0, lbl)[0]?.questions[0]?.text;
    expect(textOf("The unit of force is the.")).toBe("The unit of force is the ________.");
    expect(textOf("The ____ is a unit.")).toBe("The ____ is a unit.");
  });

  it("keeps a Persian choice with an ordinary 'all' free to move", () => {
    const options = ["همه دانش‌آموزان", "معلم", "مدیر", "همه موارد"];
    const last = new Set([1, 2, 3].map((version) => {
      const printed = buildPaperVersion([mcq("چه کسی؟", options, "معلم")], version, lbl)[0]!.questions[0]!.options;
      expect(printed.at(-1)).toBe("همه موارد");
      return printed.indexOf("همه دانش‌آموزان");
    }));
    expect([...last].some((index) => index !== 0)).toBe(true);
  });

  it("drops options from questions that have none", () => {
    expect(questionsOf(0)[3]?.options).toEqual([]);
  });

  it("translates true and false, and keys them", () => {
    const [section] = buildPaperVersion(
      [{ questionNumber: 1, questionText: "س", questionType: "true_false", options: ["True", "False"], correctAnswer: "False", marks: 1 }],
      0,
      LABELS.ur!
    );
    const [yes, no] = LABELS.ur!.trueFalseOptions;
    expect(section?.questions[0]?.options).toEqual([yes, no]);
    expect(section?.questions[0]?.answer).toContain(no);
  });
});

describe("questions about a passage", () => {
  const passages = [{ title: "The River", text: "It rises in the hills." }, { title: null, text: "Nobody asks about this one." }];
  const about = [
    { ...mcq("Where does it rise?", ["In the hills", "In the sea", "In a lake"], "In the hills"), passage: 0 },
    { questionNumber: 6, questionText: "Say why it matters.", questionType: "short_answer", marks: 3, passage: 0 },
  ];
  const sections = (version: number) => buildPaperVersion([...about, ...paper], version, lbl, { multiple_choice: 2, short_answer: 1 }, passages);

  it("follow the sections by type in one section of their own, and are all to be answered", () => {
    for (const version of [0, 1, 2]) {
      const printed = sections(version);
      expect(printed.map(({ title }) => title)).toEqual(["Multiple Choice Questions", "Short Answer Questions", "Reading Passage"]);
      const last = printed[2];
      expect(last).toMatchObject({ passage: passages[0], marks: 4, attempt: undefined });
      expect(last?.questions.map(({ number }) => number)).toEqual([5, 6]);
      expect(last?.questions.map(({ type }) => type).sort()).toEqual(["multiple_choice", "short_answer"]);
    }
  });

  it("are printed by their type when the passage is gone", () => {
    expect(buildPaperVersion(about, 0, lbl).map(({ title }) => title)).toEqual(["Multiple Choice Questions", "Short Answer Questions"]);
  });
});
