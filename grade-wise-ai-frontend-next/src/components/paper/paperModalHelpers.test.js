import test from "node:test";
import assert from "node:assert/strict";
import {
  buildBlankQuestions,
  createBlankQuestion,
  getCompleteRows,
  getEditableRows,
  getQuestionProblem,
  getTypeFields,
  normalizeLoadedQuestions,
  renameInAnswer,
  toPrintedQuestions,
  toSavedQuestions,
  toggleChosenOption,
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

const load = (question_type, own) => normalizeLoadedQuestions([{ question_type, question_text: "Q", ...own }])[0];
/** What is printed of a question beyond its text and marks. */
const print = (question) => {
  const [printed] = toPrintedQuestions([question]);
  const own = ["options", "leftItems", "rightItems", "correctAnswer"].filter((field) => field in printed);
  return Object.fromEntries(own.map((field) => [field, printed[field]]));
};

test("several right choices stay right after renaming or removing one", () => {
  const question = load("multiple_select", { options: ["Iron", "Neon", "Gold"], correct_answer: ["Iron", "Gold"] });
  assert.deepEqual(print(question), { options: ["Iron", "Neon", "Gold"], correctAnswer: '["Iron","Gold"]' });
  assert.equal(renameInAnswer(question, "Gold", "Silver"), '["Iron","Silver"]');
  assert.equal(renameInAnswer(question, "Gold", ""), '["Iron"]');
  assert.equal(toggleChosenOption(question, "Neon"), '["Iron","Neon","Gold"]');
  assert.equal(toggleChosenOption({ ...question, correctAnswer: '["Iron"]' }, "Iron"), "");
});

test("items to order are edited and printed in the right order", () => {
  const question = load("ordering", { options: ["c", "a", "b"], correct_answer: '["a","b","c"]' });
  assert.deepEqual(question.options, ["a", "b", "c"]);
  assert.deepEqual(print({ ...question, options: ["a", " ", "b2", "c"] }), { options: ["a", "b2", "c"], correctAnswer: '["a","b2","c"]' });
  assert.equal(getQuestionProblem({ ...question, options: ["a", ""] }), "needItems");
});

test("items stay in their group while either is renamed", () => {
  const question = load("categorizing", {
    options: ['{"leftItems":["Cat","Hen","Dog"],"rightItems":["Birds","Mammals"]}'],
    correct_answer: '{"Cat":"Mammals","Hen":"Birds","Dog":"Mammals"}',
  });
  assert.deepEqual([question.leftItems, question.rightItems, question.correctAnswer], [["Cat", "Hen", "Dog"], ["Birds", "Mammals"], "[1,0,1]"]);
  const edited = { ...question, leftItems: ["Lion", "Hen", ""], rightItems: ["Birds", "Cats"] };
  assert.deepEqual(print(edited), { leftItems: ["Lion", "Hen"], rightItems: ["Birds", "Cats"], correctAnswer: '{"Lion":"Cats","Hen":"Birds"}' });
  assert.equal(getQuestionProblem(question), null);
  assert.equal(getQuestionProblem({ ...question, rightItems: ["Birds", ""] }), "needGroups");
  assert.equal(getQuestionProblem({ ...question, questionType: "categorizing", ...getTypeFields("categorizing") }), "needGroups");
});

test("a number is printed with its unit", () => {
  const question = load("numerical", { options: ["m/s"], correct_answer: 12.5 });
  assert.deepEqual(print(question), { options: ["m/s"], correctAnswer: "12.5" });
  assert.deepEqual(print({ ...question, options: [] }), { correctAnswer: "12.5" });
});

test("a long answer keeps its word limit, also after editing it", () => {
  const printed = (question) => toPrintedQuestions([question])[0].wordLimit;
  assert.equal(printed(load("long_answer", { word_limit: 800 })), 800);
  const edit = (wordLimit) => printed({ ...load("long_answer", {}), wordLimit });
  assert.deepEqual([edit("450"), edit("9000"), edit("")], [450, 3000, undefined]);
  assert.equal(load("short_answer", {}).wordLimit, undefined);
  assert.equal(getTypeFields("long_answer").wordLimit, 300);
  assert.equal(getTypeFields("multiple_choice", { wordLimit: 800 }).wordLimit, undefined);
  const [blank] = buildBlankQuestions({ question_blocks: [{ question_type: "long_answer", question_count: 1, settings: { wordLimit: 600 } }] });
  assert.equal(blank.wordLimit, 600);
});
