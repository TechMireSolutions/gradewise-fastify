import test from "node:test";
import assert from "node:assert/strict";
import { existingSubjectSchema, subjectSchema } from "../schemas/examSchemas.js";
import { parseZodFieldErrors } from "./parseZodFieldErrors.js";
import { getAssessmentStatus, getAssignedWork } from "./assessmentStatus.js";
import {
  buildExamCsv,
  describeOwnSubject,
  describeSubjectResult,
  describeVerdict,
  getAddableAssessments,
  getReleaseWarning,
  toSubjectForm,
  toSubjectRequest,
} from "./exams.js";

const saved = { title: "Biology", teacherId: 11, opensAt: new Date(2027, 0, 4, 9, 0).toISOString(), closesAt: null, passPercent: null };

test("a saved subject survives the form unchanged", () => {
  const form = toSubjectForm(saved);
  assert.equal(form.opensAt, "2027-01-04");
  assert.equal(form["opensAt-time"], "09:00");
  assert.deepEqual(toSubjectRequest(form, { isShared: true }), saved);
  assert.equal("teacherId" in toSubjectRequest(form, { isShared: false }), false);
});

test("the subject form reports half a time, a wrong order and a missing teacher at their fields", () => {
  const errorsOf = (change) => parseZodFieldErrors(subjectSchema.safeParse({ ...toSubjectForm(saved), ...change }).error) ?? {};
  assert.deepEqual(errorsOf({}), {});
  assert.deepEqual(Object.keys(errorsOf({ "opensAt-time": "" })), ["opensAt-time"]);
  assert.deepEqual(Object.keys(errorsOf({ closesAt: "2027-01-03", "closesAt-time": "09:00" })), ["closesAt"]);
  assert.deepEqual(Object.keys(errorsOf({ teacherId: "" })), ["teacherId"]);
  assert.deepEqual(Object.keys(errorsOf({ passPercent: "101" })), ["passPercent"]);
  const own = toSubjectForm(saved);
  delete own.teacherId;
  assert.equal(subjectSchema.safeParse(own).success, true);
  assert.equal(existingSubjectSchema.safeParse({ assessmentId: "", passPercent: "" }).success, false);
});

test("only free assessments of the same place can become subjects", () => {
  const list = [
    { id: 1, institute_id: 7, instructor_id: 2, can_manage: true },
    { id: 2, institute_id: 7, instructor_id: 3, can_manage: true },
    { id: 3, institute_id: null, instructor_id: 2, can_manage: true },
    { id: 4, institute_id: 7, instructor_id: 2, can_manage: true, exam_id: 9 },
    { id: 5, institute_id: 7, instructor_id: 2, can_manage: false },
  ];
  const ids = (exam) => getAddableAssessments(list, exam).map(({ id }) => id);
  assert.deepEqual(ids({ instituteId: 7, isShared: true, ownerId: null }), [1, 2]);
  assert.deepEqual(ids({ instituteId: 7, isShared: false, ownerId: 2 }), [1]);
  assert.deepEqual(ids({ instituteId: null, isShared: false, ownerId: 2 }), [3]);
});

test("a release warns only about unfinished work", () => {
  assert.equal(getReleaseWarning(undefined), null);
  assert.equal(getReleaseWarning({ unfinished: 0, grading: 0 }), null);
  assert.match(getReleaseWarning({ unfinished: 1, grading: 2 }), /1 student has a subject.*2 students have answers/);
});

test("results are told in words where there are no marks", () => {
  assert.equal(describeSubjectResult({ state: "done", score: 8, totalMarks: 10 }), "8 / 10");
  assert.equal(describeSubjectResult({ state: "absent", score: 0, totalMarks: 10 }), "Absent");
  const waiting = { state: "grading", score: null, totalMarks: null, isPassed: null };
  assert.equal(describeSubjectResult(waiting), "Being graded");
  assert.equal(describeOwnSubject({ isReleased: true }, waiting), "Being graded");
  assert.equal(describeVerdict({ isPassed: null, isFinal: false }), "So far");
  assert.equal(describeVerdict({ isPassed: false, isFinal: true }), "Failed");
});

test("the CSV has a column for each subject, best result first", () => {
  const person = { email: null, className: "9-A", totalMarks: 10, isFinal: true, isPassed: true };
  const csv = buildExamCsv({
    subjects: [{ id: 1, title: "Biology" }, { id: 2, title: "Maths" }],
    students: [
      { ...person, name: "Low", signInName: "CITY-1", score: 0, percentage: 0, rank: 2, isPassed: false, subjects: [{ id: 1, state: "absent", score: 0 }] },
      { ...person, name: "High", signInName: "CITY-2", score: 9, percentage: 90, rank: 1, subjects: [{ id: 1, state: "done", score: 9 }] },
    ],
  });
  const [header, first, second] = csv.split("\n");
  assert.match(header, /Class,Biology,Maths,Total/);
  assert.equal(first, "High,CITY-2,9-A,9,Not taking it,9,10,90,1,Passed");
  assert.match(second, /^Low,CITY-1,9-A,Absent,/);
});

test("work assigned to a teacher is what has no questions yet", () => {
  const list = [{ id: 1, is_assigned: true, is_ready: false }, { id: 2, is_assigned: true, is_ready: true }, { id: 3 }];
  assert.deepEqual(getAssignedWork(list).map(({ id }) => id), [1]);
  assert.equal(getAssessmentStatus(list[0]).label, "Not written yet");
  assert.equal(getAssessmentStatus({ is_ready: true }).label, "Draft");
});
