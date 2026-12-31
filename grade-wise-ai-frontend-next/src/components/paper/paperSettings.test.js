import test from "node:test";
import assert from "node:assert/strict";
import { PAPER_TRANSLATIONS } from "../../utils/paperTranslations.js";
import {
  DEFAULT_SETTINGS,
  formatPaperDuration,
  getPaperFacts,
  getSettingsErrors,
  hasOtherTotal,
  pickRememberedSettings,
  resolveSettings,
  toPrintRequest,
} from "./paperSettings.js";

const assessment = {
  question_blocks: [{ question_type: "short_answer", question_count: 2, positive_marks: 3, duration_per_question: 2700 }],
};
const resolve = (changes, facts = getPaperFacts(assessment, null, "en")) =>
  resolveSettings({ ...DEFAULT_SETTINGS, ...changes }, facts);

test("only settings that still exist and are valid are remembered", () => {
  const saved = { columns: 2, headerFontSize: 18, textSize: "huge", totalMarks: "50", paperTime: "10:00", teacherName: "Sana" };
  assert.deepEqual(pickRememberedSettings(saved), { columns: 2, teacherName: "Sana" });
  assert.deepEqual(pickRememberedSettings(null), {});
});

test("marks follow the questions until they are typed", () => {
  const questions = [{ questionType: "short_answer", marks: 4 }, { questionType: "short_answer", marks: "2.5" }];
  assert.equal(resolve({}).totalMarks, "6");
  assert.equal(resolve({}, getPaperFacts(assessment, questions, "en")).totalMarks, "6.5");
  assert.equal(resolve({ totalMarks: "50" }, getPaperFacts(assessment, questions, "en")).totalMarks, "50");
});

test("marks and time count only the questions to attempt", () => {
  const blocks = {
    question_blocks: [
      { question_type: "short_answer", question_count: 8, positive_marks: 5, duration_per_question: 300 },
      { question_type: "true_false", question_count: 10, positive_marks: 1, duration_per_question: 60 },
    ],
  };
  const facts = getPaperFacts(blocks, null, "en", { short_answer: 5 });
  assert.equal(facts.totalMarks, 35);
  assert.equal(facts.duration, "35 Mins");
  assert.deepEqual(resolve({}, facts).sectionAttempts, { short_answer: 5 });
});

test("the duration follows added and removed questions", () => {
  const duration = (...types) => getPaperFacts(assessment, types.map((questionType) => ({ questionType, marks: 1 })), "en").duration;
  assert.equal(duration("short_answer"), "45 Mins");
  assert.equal(duration("short_answer", "short_answer", "true_false"), "1 Hour 31 Mins");
});

test("a typed total that differs from the questions is noticed", () => {
  const facts = getPaperFacts(assessment, null, "en");
  assert.equal(hasOtherTotal(resolve({}), facts), false);
  assert.equal(hasOtherTotal(resolve({ totalMarks: "50" }), facts), true);
});

test("the watermark is printed in the paper's language or as typed", () => {
  const watermarkOf = (changes) => toPrintRequest(resolve(changes), [], "en", (key) => `<${key}>`).watermark;
  assert.equal(watermarkOf({}), undefined);
  assert.equal(watermarkOf({ watermark: "sample" }), "<watermark_sample>");
  assert.equal(watermarkOf({ watermark: "custom", watermarkText: " Class 9 " }), "Class 9");
});

test("a choice that no longer fits the questions is dropped", () => {
  const attempts = { short_answer: 2 };
  const withMarks = (...marks) =>
    getPaperFacts(null, marks.map((mark) => ({ questionType: "short_answer", marks: mark })), "en", attempts);
  assert.deepEqual(withMarks(3, 3, 3).attempts, attempts);
  assert.equal(withMarks(3, 3, 3).totalMarks, 6);
  assert.deepEqual(withMarks(3, 3).attempts, {});
  assert.deepEqual(withMarks(3, 3, 5).attempts, {});
  assert.equal(withMarks(3, 3, 5).totalMarks, 11);
});

test("the duration is written in the paper's language", () => {
  assert.equal(formatPaperDuration(5400, "en"), "1 Hour 30 Mins");
  assert.equal(formatPaperDuration(7200, "ur"), "2 گھنٹے");
  assert.equal(formatPaperDuration(5400, "ar"), "ساعة و 30 دقيقة");
  assert.equal(formatPaperDuration(5400, "all"), "1 Hour 30 Mins");
});

test("choices that cannot work together are dropped", () => {
  const settings = resolve({ pageSize: "A5", columns: 2, sectionStart: "column", includeAnswerSheet: true });
  assert.equal(settings.columns, 1);
  assert.equal(settings.sectionStart, "continue");
  assert.equal(settings.includeAnswerSheet, false);
});

test("missing details are listed in form order", () => {
  const errors = getSettingsErrors(resolve({ subjectName: "Physics", paperDate: "2026-10-20", totalMarks: "0" }));
  assert.deepEqual(Object.keys(errors), ["instituteName", "teacherName", "totalMarks"]);
});

test("an empty time and logo are left out of the request", () => {
  const request = toPrintRequest(resolve({ totalMarks: "12.345" }), [], "en");
  assert.equal("paperTime" in request || "logo" in request, false);
  assert.equal(request.totalMarks, 12.35);
});

test("every language has the same paper texts", () => {
  const keys = Object.keys(PAPER_TRANSLATIONS.en);
  for (const texts of Object.values(PAPER_TRANSLATIONS)) assert.deepEqual(Object.keys(texts), keys);
});
