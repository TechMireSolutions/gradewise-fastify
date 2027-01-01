import { formatTimeTaken } from "./attemptSummary.js";
import { formatDateTime } from "./formatDate.js";
import { sanitizeFileName } from "./paperUtils.js";
import { toPlainText } from "./plainMath.js";
import { getCriterionName } from "./markingRules.js";
import { formatScore, getReviewQuestions } from "./questionResult.js";
import { getReportLabels } from "./reportLabels.js";
import { BLACK, BRAND, createReport, GRAY } from "./reportPage.js";
import { isRTLLanguage } from "./translations.js";

const percent = (value) => (value == null ? "—" : `${value}%`);

/** Pairs of a label and its value, without those that have no value. */
const known = (pairs) => pairs.filter(([, value]) => value != null && value !== "").map(([label, value]) => [label, String(value)]);

/** Two pairs to a line. */
function inTwoColumns(pairs) {
  const rows = [];
  for (let index = 0; index < pairs.length; index += 2) rows.push([...pairs[index], ...(pairs[index + 1] ?? ["", ""])]);
  return rows;
}

function getOutcome(question, labels) {
  if (question.isPendingGrading) return labels.grading;
  if (question.isCorrect) return labels.correct;
  if (question.score > 0) return labels.partial;
  return question.studentAnswer.trim() ? labels.wrong : labels.notAnswered;
}

function getFeedback({ rubricBreakdown }, labels) {
  if (!rubricBreakdown) return "";
  const statuses = { met: labels.met, partial: labels.partlyMet, missed: labels.missed };
  // Criteria with marks have rows of their own.
  const criteria = rubricBreakdown.criteria.filter(({ maxMarks }) => maxMarks === null).map(({ criterion, status, comment }) =>
    [statuses[status], criterion, comment].filter(Boolean).join(" - ")
  );
  return toPlainText([...criteria, rubricBreakdown.feedback].filter(Boolean).join("\n"));
}

const getCriterionRows = ({ rubricBreakdown }, language) =>
  (rubricBreakdown?.criteria ?? [])
    .filter(({ maxMarks }) => maxMarks !== null)
    .map(({ key, criterion, description, marks, maxMarks }) => [
      toPlainText([getCriterionName({ key, name: criterion }, language), description].filter(Boolean).join("\n")),
      formatScore(marks, maxMarks),
    ]);

function buildQuestion(question, labels, language, isTeacherCopy) {
  // What a student typed is shown exactly as typed.
  const answer = question.isTypedAnswer ? question.studentAnswer : toPlainText(question.studentAnswer);
  const choices = question.options.map((option, index) => `${index + 1}. ${toPlainText(String(option))}`).join("\n");
  return {
    passage: question.newPassage && {
      head: [[labels.passage, question.newPassage.title].filter(Boolean).join(": ")],
      body: question.newPassage.text.split("\n").filter((line) => line.trim()).map((line) => [line]),
    },
    head: [`${question.number}. ${labels[question.questionType] ?? labels.question}`, getOutcome(question, labels)],
    body: known([
      [labels.question, toPlainText(question.questionText) || labels.missingQuestion],
      [labels.choices, choices],
      [isTeacherCopy ? labels.studentAnswer : labels.yourAnswer, answer.trim() ? answer : labels.notAnswered],
      [labels.correctAnswer, toPlainText(question.correctAnswer) || labels.notAvailable],
      // In a cell of their own: beside Urdu words, "1 / 2" could be read as "2 / 1".
      [labels[question.rightParts?.label], question.rightParts?.label && question.rightParts.count],
      [labels.marks, formatScore(question.score, question.maxScore)],
      ...getCriterionRows(question, language),
      [labels.markedBy, question.teacherMark && labels.teacher],
      [labels.markReason, question.teacherMark?.reason],
      [labels.feedback, getFeedback(question, labels)],
    ]),
  };
}

/**
 * Everything the report says, as plain text. `report` as the server sends it: only staff get a
 * `comparison` with the class, and the student's own copy has no place for remarks.
 */
export function buildStudentReport({ report, questions, passages, language, isTeacherCopy = false }) {
  const labels = getReportLabels(language);
  const { assessment, student, result, comparison } = report;
  return {
    title: assessment?.title ?? labels.assessment,
    about: known([
      [labels.student, student?.name],
      [labels.teacher, assessment?.teacherName],
      [labels.signInName, student?.signInName],
      [labels.institute, assessment?.instituteName],
      [labels.className, student?.className],
      [labels.exam, assessment?.examTitle],
      [labels.rollNumber, student?.rollNumber],
      [labels.submitted, formatDateTime(result.completedAt)],
      [labels.timeTaken, formatTimeTaken(result.startedAt, result.completedAt)],
    ]),
    result: known([
      [labels.marks, `${result.score} / ${result.totalMarks}`],
      [labels.percentage, percent(result.percentage)],
      [labels.result, result.isPassed == null ? null : result.isPassed ? labels.passed : labels.failed],
    ]),
    note: result.grading > 0 ? labels.provisional : null,
    breakdown: known([
      [labels.totalQuestions, result.questions],
      [labels.marksEarned, result.marksEarned],
      [labels.correct, result.correct],
      [labels.marksLost, result.marksLost],
      [labels.partial, result.partial],
      [labels.wrong, result.wrong],
      [labels.blank, result.blank],
      [labels.grading, result.grading || null],
    ]),
    comparison:
      isTeacherCopy && comparison
        ? known([
            [labels.rank, `${comparison.rank} / ${comparison.rankedCount}`],
            [labels.classAverage, percent(comparison.classAverage)],
            [labels.highest, percent(comparison.highest)],
          ])
        : [],
    questions: getReviewQuestions(questions, passages).map((question) => buildQuestion(question, labels, language, isTeacherCopy)),
  };
}

const LIST_WIDTHS = [38, 52, 38, 52];
const MARGIN = { left: 15, right: 15 };

/** Lines to write on: remarks, then a signature and the date. */
function addRemarks({ doc, write, writeLine }, labels, isRtl, top) {
  let y = top;
  if (y > 225) {
    doc.addPage();
    y = 12;
  }
  writeLine(labels.remarks, y + 12, 12, BRAND);
  doc.setDrawColor(...GRAY);
  for (const offset of [22, 31]) doc.line(15, y + offset, 195, y + offset);
  const columns = isRtl ? [[195, 115], [95, 15]] : [[15, 95], [115, 195]];
  [labels.signature, labels.date].forEach((label, index) => {
    const [start, end] = columns[index];
    doc.line(start, y + 48, end, y + 48);
    write(label, start, y + 54, 10, GRAY, isRtl ? { align: "right" } : undefined);
  });
}

/**
 * Saves the result report of one student as a PDF, in the exam's language. The first page holds the
 * details and the result, so that it can be printed alone.
 */
export async function downloadStudentReport({ report, questions, passages, language, isTeacherCopy = false }) {
  const labels = getReportLabels(language);
  const isRtl = isRTLLanguage(language);
  const content = buildStudentReport({ report, questions, passages, language, isTeacherCopy });
  const pdf = await createReport({ text: JSON.stringify(content), isRtl, heading: labels.heading });
  const { doc, writeLine, addTable, finish } = pdf;

  const addList = (pairs, startY) =>
    addTable({ startY, margin: MARGIN, body: inTwoColumns(pairs), cellWidths: LIST_WIDTHS, styles: { fontSize: 10, cellPadding: 1.5 } });

  let y = addTable({ startY: 37, margin: MARGIN, body: [[content.title]], styles: { fontSize: 15, cellPadding: 1.5 } });
  y = addList(content.about, y + 2);
  y = addTable({
    startY: y + 6,
    margin: MARGIN,
    head: content.result.map(([label]) => label),
    body: [content.result.map(([, value]) => value)],
    cellWidths: content.result.map(() => 180 / content.result.length),
    styles: { fontSize: 13 },
  });
  if (content.note) {
    y += 7;
    writeLine(content.note, y, 10, BLACK);
  }
  writeLine(labels.breakdown, y + 11, 12, BRAND);
  y = addList(content.breakdown, y + 14);
  if (content.comparison.length > 0) {
    writeLine(labels.comparison, y + 11, 12, BRAND);
    y = addList(content.comparison, y + 14);
  }
  if (isTeacherCopy) addRemarks(pdf, labels, isRtl, y);

  if (content.questions.length > 0) {
    doc.addPage();
    writeLine(labels.review, 20, 14, BRAND);
    y = 20;
    for (const { passage, ...question } of content.questions) {
      if (passage) y = addTable({ startY: y + 6, margin: MARGIN, styles: { overflow: "linebreak", fontSize: 10 }, theme: "grid", ...passage });
      y = addTable({
        startY: y + 6,
        margin: MARGIN,
        // A question moves to the next page rather than being cut, unless it is longer than a page.
        pageBreak: "avoid",
        rowPageBreak: "avoid",
        cellWidths: [45, 135],
        styles: { overflow: "linebreak", fontSize: 10 },
        theme: "grid",
        ...question,
      });
    }
  }

  const name = [content.title, report.student?.name].filter(Boolean).map(sanitizeFileName).join("_");
  finish(labels, `Gradewise_Report_${name}.pdf`);
}
