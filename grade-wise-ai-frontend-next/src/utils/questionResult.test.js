import test from "node:test";
import assert from "node:assert/strict";
import {
  formatQuestionType,
  formatScore,
  getAnswerOutcome,
  getReviewQuestions,
  getRubricStatusMeta,
  normalizeQuestionResult,
  normalizeRubricBreakdown,
  normalizeRubricStatus,
} from "./questionResult.js";

test("normalizeQuestionResult maps camelCase submission details", () => {
  const result = normalizeQuestionResult({
    questionId: 12,
    questionText: "Explain snapshot isolation.",
    questionType: "short_answer",
    options: null,
    correctAnswer: "Each transaction sees a consistent snapshot.",
    studentAnswer: "A transaction sees a snapshot.",
    isCorrect: false,
    score: "2.50",
    maxScore: 4,
    rubricPoints: ["Mentions snapshot (2 pts)", "Explains the trade-off (2 pts)"],
    rubricBreakdown: {
      awardedScore: 2.5,
      maxScore: 4,
      criteria: [
        { criterion: "Mentions snapshot (2 pts)", status: "met", comment: "Yes." },
        { criterion: "Explains the trade-off (2 pts)", status: "missed" },
      ],
      feedback: "Good start.",
    },
  });

  assert.equal(result.questionId, 12);
  assert.equal(result.questionText, "Explain snapshot isolation.");
  assert.equal(result.questionType, "short_answer");
  assert.equal(result.correctAnswer, "Each transaction sees a consistent snapshot.");
  assert.equal(result.studentAnswer, "A transaction sees a snapshot.");
  assert.equal(result.isCorrect, false);
  assert.equal(result.score, 2.5);
  assert.equal(result.maxScore, 4);
  assert.deepEqual(result.rubricPoints, [
    "Mentions snapshot (2 pts)",
    "Explains the trade-off (2 pts)",
  ]);
  assert.equal(result.rubricBreakdown.awardedScore, 2.5);
  assert.equal(result.rubricBreakdown.criteria.length, 2);
  assert.equal(result.rubricBreakdown.feedback, "Good start.");
});

test("normalizeQuestionResult supports legacy snake_case instructor analytics rows", () => {
  const result = normalizeQuestionResult({
    questionId: 7,
    question_text: "What is 2 + 2?",
    question_type: "multiple_choice",
    options: ["2", "3", "4", "5"],
    correct_answer: "4",
    student_answer: "3",
    positive_marks: "1.00",
    negative_marks: "0.25",
    score: "-0.25",
    question_order: 3,
  });

  assert.equal(result.questionText, "What is 2 + 2?");
  assert.equal(result.questionType, "multiple_choice");
  assert.equal(result.questionOrder, 3);
  assert.deepEqual(result.options, ["2", "3", "4", "5"]);
  assert.equal(result.correctAnswer, "4");
  assert.equal(result.studentAnswer, "3");
  assert.equal(result.isCorrect, false);
  assert.equal(result.score, -0.25);
  assert.equal(result.maxScore, 1);
});

test("normalizeQuestionResult falls back to normalized string comparison when isCorrect is missing", () => {
  assert.equal(
    normalizeQuestionResult({ correctAnswer: "Snapshot Isolation", studentAnswer: " snapshot isolation " }).isCorrect,
    true
  );
  assert.equal(
    normalizeQuestionResult({ correctAnswer: "True", studentAnswer: "yes" }).isCorrect,
    true
  );
  assert.equal(
    normalizeQuestionResult({ correctAnswer: "A", studentAnswer: "" }).isCorrect,
    false
  );
  assert.equal(
    normalizeQuestionResult({ correctAnswer: "A", studentAnswer: null }).isCorrect,
    false
  );
});

test("normalizeRubricStatus and getRubricStatusMeta map known and unknown statuses", () => {
  assert.equal(normalizeRubricStatus("met"), "met");
  assert.equal(normalizeRubricStatus("PARTIAL"), "partial");
  assert.equal(normalizeRubricStatus("missed"), "missed");
  assert.equal(normalizeRubricStatus(true), "met");
  assert.equal(normalizeRubricStatus(false), "missed");
  assert.equal(normalizeRubricStatus("something-else"), "unknown");
  assert.equal(normalizeRubricStatus(undefined), "unknown");

  assert.deepEqual(getRubricStatusMeta("met"), { label: "Met", variant: "success" });
  assert.deepEqual(getRubricStatusMeta("partial"), { label: "Partial", variant: "warning" });
  assert.deepEqual(getRubricStatusMeta("missed"), { label: "Missed", variant: "danger" });
  assert.deepEqual(getRubricStatusMeta("unknown"), { label: "Not graded", variant: "neutral" });
});

test("normalizeRubricBreakdown handles valid and malformed values", () => {
  const breakdown = normalizeRubricBreakdown({
    awarded_score: 1.5,
    max_score: 3,
    criteria: [
      { criterion: "Mentions X", status: "yes", comment: "Good" },
      { criterion: "", status: "met" },
      null,
    ],
    feedback: "  Keep going.  ",
  });
  assert.equal(breakdown.awardedScore, 1.5);
  assert.equal(breakdown.maxScore, 3);
  assert.deepEqual(breakdown.criteria, [
    { criterion: "Mentions X", status: "met", comment: "Good", key: null, description: "", marks: null, maxMarks: null },
  ]);
  assert.equal(breakdown.feedback, "Keep going.");

  assert.equal(normalizeRubricBreakdown(null), null);
  assert.equal(normalizeRubricBreakdown("not-an-object"), null);
  assert.equal(normalizeRubricBreakdown([]), null);
});

test("formatScore formats whole and decimal scores without trailing zeroes", () => {
  assert.equal(formatScore(2.5, 4), "2.5 / 4");
  assert.equal(formatScore(3, 3), "3 / 3");
  assert.equal(formatScore(1.234, 4), "1.23 / 4");
  assert.equal(formatScore(null, 0), "0");
  assert.equal(formatScore("bad", 2), "0 / 2");
});

test("getAnswerOutcome labels correct, partial and incorrect answers", () => {
  assert.deepEqual(getAnswerOutcome(true, 4), { label: "Correct", variant: "success" });
  assert.deepEqual(getAnswerOutcome(false, 2.5), { label: "Partial", variant: "warning" });
  assert.deepEqual(getAnswerOutcome(false, 0), { label: "Incorrect", variant: "danger" });
  assert.deepEqual(getAnswerOutcome(false, -0.25), { label: "Incorrect", variant: "danger" });
});

test("normalizeQuestionResult parses stringified options and preserves zero-score answers", () => {
  const result = normalizeQuestionResult({
    questionText: "Pick one",
    options: '["A","B","C","D"]',
    correctAnswer: "A",
    studentAnswer: "",
    isCorrect: false,
    score: "0",
    maxScore: 1,
  });
  assert.deepEqual(result.options, ["A", "B", "C", "D"]);
  assert.equal(result.studentAnswer, "");
  assert.equal(result.isCorrect, false);
  assert.equal(result.score, 0);
  assert.equal(result.maxScore, 1);
});

test("formatQuestionType replaces underscores with spaces cleanly", () => {
  assert.equal(formatQuestionType("multiple_choice"), "multiple choice");
  assert.equal(formatQuestionType("fill_in_the_blank"), "fill in the blank");
  assert.equal(formatQuestionType(""), "");
  assert.equal(formatQuestionType(null), "");
});

test("answers without a verdict show as awaiting grading, unanswered ones do not", () => {
  const pending = normalizeQuestionResult({ studentAnswer: "A paraphrase.", correctAnswer: "Model.", isCorrect: null });
  assert.equal(pending.isPendingGrading, true);
  assert.deepEqual(getAnswerOutcome(pending.isCorrect, pending.score, pending.isPendingGrading), {
    label: "Awaiting grading",
    variant: "neutral",
  });
  assert.equal(normalizeQuestionResult({ studentAnswer: null, isCorrect: null }).isPendingGrading, false);
  assert.equal(normalizeQuestionResult({ studentAnswer: "x", isCorrect: false }).isPendingGrading, false);
});

test("getReviewQuestions numbers questions from 1 although the backend counts from 0", () => {
  const results = [{ questionOrder: 0 }, { questionOrder: 1 }, { questionOrder: 2 }];
  assert.deepEqual(getReviewQuestions(results).map((question) => question.number), [1, 2, 3]);
});

test("getReviewQuestions shows matching answers as pairs, not JSON", () => {
  const [question] = getReviewQuestions([
    {
      questionType: "matching",
      options: ['{"leftItems":["Cat","Dog"],"rightItems":["Bark","Meow"]}'],
      correctAnswer: '{"Cat":"Meow","Dog":"Bark"}',
      studentAnswer: '[["Cat","Bark"]]',
    },
  ]);
  assert.deepEqual(question.options, []);
  assert.equal(question.correctAnswer, "Cat - Meow\nDog - Bark");
  assert.equal(question.studentAnswer, "Cat - Bark");
});

test("getReviewQuestions shows true/false answers in the exam's language", () => {
  const read = (options, correctAnswer, studentAnswer) => {
    const [question] = getReviewQuestions([
      { questionType: "true_false", options, correctAnswer, studentAnswer },
    ]);
    return [question.correctAnswer, question.studentAnswer];
  };
  assert.deepEqual(read(["درست", "غلط"], "True", "false"), ["درست", "غلط"]);
  assert.deepEqual(read(null, false, "true"), ["False", "True"]);
  assert.deepEqual(read(["True", "False"], "True", null), ["True", ""]);
});

test("getReviewQuestions counts the correct pairs of a matching answer", () => {
  const matching = { questionType: "matching", correctAnswer: '[["a","1"],["b","2"],["c","3"]]' };
  const countFor = (studentAnswer, own = {}) => getReviewQuestions([{ ...matching, studentAnswer, ...own }])[0].correctPairs;
  assert.deepEqual(countFor('[["A","1"],["b","3"]]'), { right: 1, total: 3 });
  assert.equal(countFor("[]"), null);
  assert.equal(countFor(null), null);
  assert.equal(countFor("x", { questionType: "short_answer" }), null);
});
