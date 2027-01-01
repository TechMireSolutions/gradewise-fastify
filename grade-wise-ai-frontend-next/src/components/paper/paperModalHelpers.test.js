import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBlankQuestions,
  createBlankQuestion,
  getCompleteRows,
  getEditableRows,
  getQuestionProblem,
  normalizeLoadedQuestions,
  renameInAnswer,
  toPrintedQuestions,
  toSavedQuestions,
} from "./paperModalHelpers.js";

test("normalizeLoadedQuestions takes marks from the question, then its own block", () => {
  const assessment = {
    question_blocks: [
      { question_type: "multiple_choice", positive_marks: 1 },
      { question_type: "short_answer", positive_marks: 3 },
    ],
  };
  const loaded = [
    { question_type: "short_answer", question_text: "From the backend", positive_marks: 2 },
    { question_type: "short_answer", question_text: "Without marks" },
    { question_type: "short_answer", question_text: "Edited", marks: 5, positive_marks: 2 },
  ];
  assert.deepEqual(
    normalizeLoadedQuestions(loaded, assessment).map((question) => question.marks),
    [2, 3, 5]
  );
});

test("the correct answer survives loading and printing", () => {
  const loaded = [
    { question_type: "multiple_choice", question_text: "Q", options: ["Newton", "Joule"], correct_answer: "joule" },
    { question_type: "multiple_choice", question_text: "Q", options: ["Newton", "Joule"], correct_answer: "A" },
    { question_type: "true_false", question_text: "Q", options: ["درست", "غلط"], correct_answer: "False" },
    { question_type: "short_answer", question_text: "Q", correct_answer: "V = IR" },
  ];
  const printed = toPrintedQuestions(normalizeLoadedQuestions(loaded, null));
  assert.deepEqual(printed.map((question) => question.correctAnswer), ["Joule", "Newton", "غلط", "V = IR"]);
});

test("only questions with choices get options", () => {
  const loaded = ["short_answer", "fill_in_the_blank"].map((question_type) => ({ question_type, question_text: "Q" }));
  for (const question of toPrintedQuestions(normalizeLoadedQuestions(loaded, null))) {
    assert.equal("options" in question, false);
  }
});

test("questions to write by hand are empty and as many as the assessment has", () => {
  const questions = buildBlankQuestions({
    question_blocks: [
      { question_type: "multiple_choice", question_count: 12, positive_marks: 2 },
      { question_type: "matching", question_count: 1 },
    ],
  });
  assert.equal(questions.length, 13);
  assert.equal(questions[0].marks, 2);
  assert.ok(questions.every((question) => question.questionText === ""));
  assert.equal(getQuestionProblem(questions[0]), "needText");
});

test("getQuestionProblem says what keeps a question from printing", () => {
  const written = (type, changes) => ({ ...createBlankQuestion(type), questionText: "Q", ...changes });
  assert.equal(getQuestionProblem(written("multiple_choice")), "needOptions");
  assert.equal(getQuestionProblem(written("multiple_choice", { options: ["a", "b", ""] })), null);
  assert.equal(getQuestionProblem(written("matching")), "needPairs");
  assert.equal(getQuestionProblem(written("short_answer")), null);
});

test("getEditableRows offers three blank rows for an empty matching question", () => {
  assert.deepEqual(getEditableRows({}, "en"), {
    leftItems: ["", "", ""],
    rightItems: ["", "", ""],
    extraItems: [],
  });
});

test("blank rows stay while editing and are left out of the paper", () => {
  const question = { leftItems: ["a", "", "c", ""], rightItems: ["1", "2", "3", ""] };
  assert.equal(getEditableRows(question, "en").leftItems.length, 4);
  assert.deepEqual(getCompleteRows(question, "en"), {
    leftItems: ["a", "c"],
    rightItems: ["1", "3"],
  });
});

test("questions remember their block, and take its marks", () => {
  const assessment = {
    question_blocks: [
      { id: 7, question_type: "true_false", question_count: 1, positive_marks: 1 },
      { id: 8, question_type: "true_false", question_count: 1, positive_marks: 5 },
    ],
  };
  assert.deepEqual(buildBlankQuestions(assessment).map(({ blockId, marks }) => [blockId, marks]), [[7, 1], [8, 5]]);
  const [loaded] = normalizeLoadedQuestions([{ question_type: "true_false", question_text: "Q", block_id: 8 }], assessment);
  assert.equal(loaded.blockId, 8);
  assert.equal(toSavedQuestions([loaded])[0].blockId, 8);
});

test("a word bank and the answers of several blanks survive editing", () => {
  const loaded = {
    question_type: "fill_in_the_blank",
    question_text: "The ____ makes ____.",
    options: ["salt", "leaf", "sugar", "root"],
    correct_answer: '["leaf","sugar"]',
  };
  const [question] = normalizeLoadedQuestions([loaded]);
  assert.equal(question.correctAnswer, "leaf | sugar");
  assert.equal(renameInAnswer(question, "sugar", "starch"), "leaf | starch");
  const [printed] = toPrintedQuestions([question]);
  assert.deepEqual(printed.options, loaded.options);
  assert.equal(printed.correctAnswer, loaded.correct_answer);
  // One blank can have an answer with a line in it.
  assert.equal(toPrintedQuestions([{ ...question, questionText: "It is ____.", correctAnswer: "|x|" }])[0].correctAnswer, "|x|");
});

test("extra items are printed without a match", () => {
  const loaded = { question_type: "matching", question_text: "Match", left_items: ["a", "b"], right_items: ["1", "2"], extra_items: ["3"], correct_answer: '{"a":"1","b":"2"}' };
  const [question] = normalizeLoadedQuestions([loaded]);
  assert.deepEqual(question.extraItems, ["3"]);
  const [printed] = toPrintedQuestions([{ ...question, extraItems: ["3", " "] }]);
  assert.deepEqual([printed.rightItems, printed.extraItems, printed.correctAnswer], [["1", "2"], ["3"], '{"a":"1","b":"2"}']);
});
