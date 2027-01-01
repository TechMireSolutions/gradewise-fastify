import test from "node:test";
import assert from "node:assert/strict";
import { REPORT_LABELS } from "./reportLabels.js";
import { buildStudentReport } from "./studentReport.js";

const report = {
  assessment: { title: "Ethics", examTitle: null, teacherName: "Sara", instituteName: "City School", passPercent: null },
  student: { name: "Hina", signInName: "CITY-7", className: null, rollNumber: "7" },
  result: {
    questions: 3, correct: 1, partial: 0, wrong: 1, blank: 1, grading: 0, marksEarned: 2, marksLost: 0.5, totalMarks: 6,
    score: 1.5, percentage: 25, isPassed: null, startedAt: "2027-01-01T10:00:00Z", completedAt: "2027-01-01T10:16:32Z",
  },
  comparison: { rank: 2, rankedCount: 9, classAverage: 51.5, highest: 78 },
};
const questions = [
  { questionType: "multiple_choice", questionText: "Pick", options: ["a", "b"], correctAnswer: "a", studentAnswer: "b", isCorrect: false, score: "-0.50", positiveMarks: "2.00" },
  { questionType: "fill_in_the_blank", questionText: "[1] and [2]", correctAnswer: '["x","y"]', studentAnswer: '["",""]', isCorrect: false, score: "0", positiveMarks: "2.00" },
  {
    questionType: "short_answer", questionText: "Why?", correctAnswer: "Because", studentAnswer: "So", isCorrect: false, score: "1", positiveMarks: "2.00",
    rubricBreakdown: { criteria: [{ criterion: "Reason", status: "partial", comment: "Too short" }], feedback: "Say more." },
  },
];
const valueOf = (pairs, label) => pairs.find(([own]) => own === label)?.[1];
const en = REPORT_LABELS.en;

test("the teacher's copy compares with the class, the student's own never does", () => {
  const teacher = buildStudentReport({ report, questions, language: "en", isTeacherCopy: true });
  assert.deepEqual(teacher.comparison, [[en.rank, "2 / 9"], [en.classAverage, "51.5%"], [en.highest, "78%"]]);
  assert.equal(valueOf(teacher.questions[0].body, en.studentAnswer), "b");
  const own = buildStudentReport({ report, questions, language: "en" });
  assert.deepEqual(own.comparison, []);
  assert.equal(valueOf(own.questions[0].body, en.yourAnswer), "b");
});

test("details that are not known are left out", () => {
  const { about, result } = buildStudentReport({ report, questions, language: "en" });
  assert.equal(valueOf(about, en.className), undefined);
  assert.equal(valueOf(about, en.rollNumber), "7");
  assert.equal(valueOf(about, en.timeTaken), "16m 32s");
  assert.deepEqual(result, [[en.marks, "1.5 / 6"], [en.percentage, "25%"]]);
});

test("the verdict shows only with a pass mark, and an ungraded result is provisional", () => {
  const build = (own) => buildStudentReport({ report: { ...report, result: { ...report.result, ...own } }, questions, language: "en" });
  assert.equal(valueOf(build({ isPassed: false }).result, en.result), "Failed");
  assert.equal(build({}).note, null);
  assert.equal(build({ grading: 1 }).note, en.provisional);
});

test("each question says how it was marked", () => {
  const [choice, blank, written] = buildStudentReport({ report, questions, language: "en" }).questions;
  assert.deepEqual(choice.head, ["1. Multiple choice", "Wrong"]);
  assert.equal(valueOf(choice.body, en.marks), "-0.5 / 2");
  assert.equal(valueOf(choice.body, en.choices), "1. a\n2. b");
  assert.equal(blank.head[1], "Not answered");
  assert.equal(valueOf(blank.body, en.correctAnswer), "x, y");
  assert.equal(written.head[1], "Partly correct");
  assert.equal(valueOf(written.body, en.feedback), "Partly met - Reason - Too short\nSay more.");
});

test("each criterion has its marks, and built-in ones are in the exam's language", () => {
  const graded = {
    ...questions[2],
    rubricBreakdown: {
      feedback: "Say more.",
      criteria: [
        { key: "facts", criterion: "Correct facts", status: "met", marks: 1, maxMarks: 1 },
        { criterion: "Style", status: "missed", marks: 0, maxMarks: 1 },
      ],
    },
  };
  const bodyIn = (language) => buildStudentReport({ report, questions: [graded], language }).questions[0].body;
  assert.equal(valueOf(bodyIn("en"), "Correct facts"), "1 / 1");
  assert.equal(valueOf(bodyIn("ur"), "درست معلومات"), "1 / 1");
  assert.equal(valueOf(bodyIn("ur"), "Style"), "0 / 1");
  assert.equal(valueOf(bodyIn("en"), en.feedback), "Say more.");
});

test("a mark that a teacher changed says so, with the reason", () => {
  const build = (teacherMark) => buildStudentReport({ report, questions: [{ ...questions[2], teacherMark }], language: "en" }).questions[0].body;
  assert.equal(valueOf(build({ reason: "Good example" }), en.markedBy), "Teacher");
  assert.equal(valueOf(build({ reason: "Good example" }), en.markReason), "Good example");
  assert.equal(valueOf(build({ reason: null }), en.markReason), undefined);
  assert.equal(valueOf(build(null), en.markedBy), undefined);
});

test("a passage stands before the first question about it", () => {
  const about = questions.slice(0, 2).map((question) => ({ ...question, passage: 0 }));
  const passages = [{ position: 0, title: "The River", text: "It rises here.\n\nIt ends there." }];
  const [first, second] = buildStudentReport({ report, questions: about, passages, language: "en" }).questions;
  assert.deepEqual(first.passage, { head: ["Reading passage: The River"], body: [["It rises here."], ["It ends there."]] });
  assert.equal(second.passage, null);
});
