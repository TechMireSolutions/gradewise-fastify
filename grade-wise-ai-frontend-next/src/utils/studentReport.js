import { getSignInName } from "./signInName.js";
import { formatDate } from "./formatDate.js";
import { getAttemptSummary } from "./attemptSummary.js";
import { getReportLabels } from "./reportLabels.js";
import { isRTLLanguage } from "./translations.js";
import { getReviewQuestions } from "./questionResult.js";
import { sanitizeFileName } from "./paperUtils.js";
import { toPlainText } from "./plainMath.js";
import { getCellHooks, setReportFonts, writeText } from "./reportText.js";

const BRAND = [67, 24, 255];
const TABLE_BRAND = [79, 70, 229];
const BLACK = [0, 0, 0];
const GRAY = [100, 100, 100];

/** Builds the student's performance report, in the exam's language, and saves it as a PDF. */
export async function downloadStudentReport({ user, details }) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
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

  const doc = new jsPDF();
  const font = await setReportFonts(doc, [summary.title, user?.name, ...questionRows.flat()].join(" "), isRtl);
  const cellStyles = {
    ...(font && { font, fontStyle: "normal" }),
    ...(isRtl && { halign: "right" }),
  };
  // A right-to-left table starts with its first column on the right.
  const inReadingOrder = (cells) => (isRtl ? cells.toReversed() : cells);

  const write = (text, x, y, size, color, options) => {
    doc.setFontSize(size);
    doc.setTextColor(...color);
    writeText(doc, text, x, y, options);
  };
  const writeLine = (text, y, size, color) =>
    write(text, isRtl ? 195 : 15, y, size, color, isRtl ? { align: "right" } : undefined);

  doc.setFillColor(...BRAND);
  doc.rect(0, 0, 210, 40, "F");
  writeLine(`Gradewise AI - ${labels.heading}`, 25, 22, [255, 255, 255]);

  writeLine(`${labels.assessment}: ${summary.title}`, 55, 16, BLACK);
  // Brackets around Latin text are misplaced in a right-to-left line.
  const name = user?.name || labels.student;
  const email = getSignInName(user);
  writeLine(`${labels.student}: ${isRtl ? `${name} - ${email}` : `${name} (${email})`}`, 65, 11, GRAY);
  writeLine(`${labels.date}: ${formatDate(new Date())}`, 72, 11, GRAY);

  autoTable(doc, {
    startY: 80,
    head: [inReadingOrder([labels.metric, labels.value])],
    body: [
      [labels.score, `${summary.correctCount} / ${summary.questionCount}`],
      [labels.percentage, `${summary.scorePercentage}%`],
      [labels.totalQuestions, summary.questionCount],
      [labels.correct, summary.correctCount],
      [labels.incorrect, summary.incorrectCount],
      ...(summary.pendingCount > 0 ? [[labels.pending, summary.pendingCount]] : []),
      [labels.timeTaken, summary.timeTaken],
    ].map(inReadingOrder),
    styles: cellStyles,
    headStyles: { fillColor: BRAND, ...cellStyles },
    ...getCellHooks(doc),
  });

  const reviewY = doc.lastAutoTable.finalY + 15;
  writeLine(labels.review, reviewY, 16, BRAND);

  if (questions.length > 0) {
    autoTable(doc, {
      startY: reviewY + 8,
      head: [inReadingOrder([labels.question, labels.yourAnswer, labels.correctAnswer])],
      body: questionRows.map(inReadingOrder),
      headStyles: { fillColor: TABLE_BRAND, ...cellStyles },
      columnStyles: Object.fromEntries(
        inReadingOrder([95, 42, 42]).map((cellWidth, column) => [column, { cellWidth }])
      ),
      styles: { overflow: "linebreak", fontSize: 9, ...cellStyles },
      ...getCellHooks(doc),
    });
  } else {
    writeLine(labels.noDetails, reviewY + 10, 11, GRAY);
  }

  const pageCount = doc.internal.getNumberOfPages();
  for (let page = 1; page <= pageCount; page++) {
    doc.setPage(page);
    write(
      `${labels.page} ${page} ${labels.of} ${pageCount} - ${labels.generatedBy}`,
      105,
      290,
      10,
      [150, 150, 150],
      { align: "center" }
    );
  }

  doc.save(`Gradewise_Report_${sanitizeFileName(summary.title)}.pdf`);
}
