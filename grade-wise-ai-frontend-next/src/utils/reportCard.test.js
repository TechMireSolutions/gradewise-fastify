import test from "node:test";
import assert from "node:assert/strict";
import { buildReportCard, describeExam, describeResult } from "./reportCard.js";

const exam = {
  title: "Mid-Term", isReleased: true, isFinal: true, isPassed: false, percentage: 40, score: 8, totalMarks: 20, rank: 2, rankedCount: 30, classAverage: 55.5,
  subjects: [{ title: "Biology", state: "done", score: 8, totalMarks: 10, isPassed: true }, { title: "Maths", state: "absent", score: 0, totalMarks: 10 }],
};
const result = { title: "Quiz", instructorName: "Sara", instituteName: "City School", completedAt: "2027-01-04T10:00:00Z", percentage: 80, isGrading: false, isPassed: null };

test("a result says whether it passed only when there is a pass mark", () => {
  assert.equal(describeResult(result), "80%");
  assert.equal(describeResult({ ...result, isPassed: true }), "80%, passed");
  assert.equal(describeResult({ ...result, percentage: null, isGrading: true }), "Being graded");
});

test("an exam's line has the total, rank and verdict", () => {
  assert.equal(describeExam(exam), "40% (8 / 20), rank 2 of 30, class average 55.5%, failed");
  assert.equal(describeExam({ ...exam, isFinal: false, isPassed: null }), "40% (8 / 20), rank 2 of 30, class average 55.5%, so far");
});

test("the card leaves out exams that are not released", () => {
  const report = { average: 80, passRate: null, completed: 1, results: [result], exams: [exam, { title: "Final", isReleased: false, subjects: [{ title: "Physics", state: "submitted" }] }] };
  const own = buildReportCard({ report });
  assert.doesNotMatch(JSON.stringify(own), /Final|Physics/);
  assert.deepEqual(own.exams.map(([title]) => title.trim()), ["Mid-Term", "Biology", "Maths"]);
  assert.equal(own.exams[1][1], "8 / 10, passed");
  assert.equal(own.results[0][1], "City School");
  assert.deepEqual(own.summary.map(([label]) => label), ["Average", "Finished assessments"]);
  assert.deepEqual(buildReportCard({ report: { ...report, passRate: 50 } }).summary[1], ["Pass rate", "50%"]);
  assert.equal(buildReportCard({ report, instituteName: "City School" }).results[0][1], "Sara");
});
