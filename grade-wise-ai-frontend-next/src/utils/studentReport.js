import { getSignInName } from "./signInName.js";
import { formatDate } from "./formatDate.js";
import { getAttemptSummary } from "./attemptSummary.js";
import { getReportLabels } from "./reportLabels.js";
import { isRTLLanguage } from "./translations.js";
import { getReviewQuestions } from "./questionResult.js";
import { sanitizeFileName } from "./paperUtils.js";
import { toPlainText } from "./plainMath.js";
import { BLACK, BRAND, createReport, GRAY } from "./reportPage.js";

const TABLE_BRAND = [79, 70, 229];

/** Builds the student's performance report, in the exam's language, and saves it as a PDF. */
export async function downloadStudentReport({ user, details }) {
  const summary = getAttemptSummary(details);
  const labels = getReportLabels(details.language);
  const isRtl = isRTLLanguage(details.language);
  const questions = getReviewQuestions(details.results);
  const questionRows = questions.map((question) => [
    `${question.number}. ${toPlainText(question.questionText) || labels.missingQuestion}`,
    // What a student typed is shown exactly as typed.
    (question.isTypedAnswer ? question.studentAnswer : toPlainText(question.studentAnswer)) || labels.notAnswered,
    toPlainText(question.correctAnswer) || labels.notAvailable,
  ]);

  const { inReadingOrder, writeLine, addTable, finish } = await createReport({
    text: [summary.title, user?.name, ...questionRows.flat()].join(" "),
    isRtl,
    heading: `Gradewise AI - ${labels.heading}`,
  });

  writeLine(`${labels.assessment}: ${summary.title}`, 55, 16, BLACK);
  // Brackets around Latin text are misplaced in a right-to-left line.
  const name = user?.name || labels.student;
  const email = getSignInName(user);
  writeLine(`${labels.student}: ${isRtl ? `${name} - ${email}` : `${name} (${email})`}`, 65, 11, GRAY);
  writeLine(`${labels.date}: ${formatDate(new Date())}`, 72, 11, GRAY);

  const reviewY =
    addTable({
      startY: 80,
      head: [labels.metric, labels.value],
      body: [
        [labels.score, `${summary.correctCount} / ${summary.questionCount}`],
        [labels.percentage, `${summary.scorePercentage}%`],
        [labels.totalQuestions, summary.questionCount],
        [labels.correct, summary.correctCount],
        [labels.incorrect, summary.incorrectCount],
        ...(summary.pendingCount > 0 ? [[labels.pending, summary.pendingCount]] : []),
        [labels.timeTaken, summary.timeTaken],
      ],
    }) + 15;
  writeLine(labels.review, reviewY, 16, BRAND);

  if (questions.length > 0) {
    addTable({
      startY: reviewY + 8,
      headColor: TABLE_BRAND,
      head: [labels.question, labels.yourAnswer, labels.correctAnswer],
      body: questionRows,
      columnStyles: Object.fromEntries(inReadingOrder([95, 42, 42]).map((cellWidth, column) => [column, { cellWidth }])),
      styles: { overflow: "linebreak", fontSize: 9 },
    });
  } else {
    writeLine(labels.noDetails, reviewY + 10, 11, GRAY);
  }

  finish(labels, `Gradewise_Report_${sanitizeFileName(summary.title)}.pdf`);
}
