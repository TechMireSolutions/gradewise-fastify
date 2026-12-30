import { formatDate } from "./formatDate.js";
import { getAttemptSummary } from "./attemptSummary.js";
import { getReportLabels } from "./reportLabels.js";
import { isRTLLanguage } from "./translations.js";
import { getReviewQuestions } from "./questionResult.js";
import { sanitizeFileName } from "./paperUtils.js";

const BRAND = [67, 24, 255];
const TABLE_BRAND = [79, 70, 229];
const BLACK = [0, 0, 0];
const GRAY = [100, 100, 100];

const ARABIC_FONT = "NotoSansArabic";
const ARABIC_FONT_URL = "/fonts/NotoSansArabic-Regular.ttf";
const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFC]/;

/** jsPDF settings that lay a line out from the right, keeping numbers and Latin words readable. */
const RIGHT_TO_LEFT = {
  isInputVisual: false,
  isOutputVisual: true,
  isInputRtl: true,
  isOutputRtl: false,
  isSymmetricSwapping: true,
};

/**
 * Gives each letter its joined shape. jsPDF also joins a letter to the punctuation
 * after it, so a non-joiner separates the two while shaping and is then removed.
 */
const shapeArabic = (doc, text) =>
  doc.processArabic(text.replace(/(?=[؟،؛۔:])/g, "\u200C")).replaceAll("\u200C", "");

/** The built-in PDF fonts have no Urdu, Arabic or Persian letters, so those reports embed one. */
async function embedArabicFont(doc) {
  const response = await fetch(ARABIC_FONT_URL);
  if (!response.ok) throw new Error(`Could not load the report font (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let start = 0; start < bytes.length; start += 8192) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  }
  doc.addFileToVFS(`${ARABIC_FONT}.ttf`, binary);
  doc.addFont(`${ARABIC_FONT}.ttf`, ARABIC_FONT, "normal");
  doc.setFont(ARABIC_FONT, "normal");
}

/**
 * autoTable hooks that draw right-to-left cells. autoTable passes a cell's lines
 * together, which jsPDF prints in the wrong order, so each line is drawn alone.
 */
function rightToLeftCells(doc) {
  const linesByCell = new WeakMap();
  return {
    willDrawCell: ({ cell }) => {
      if (!ARABIC_SCRIPT.test(cell.text.join(" "))) return;
      linesByCell.set(cell, cell.text);
      cell.text = [""];
    },
    didDrawCell: ({ cell }) => {
      const lineHeight = (cell.styles.fontSize / doc.internal.scaleFactor) * doc.getLineHeightFactor();
      linesByCell.get(cell)?.forEach((line, index) => {
        doc.text(
          shapeArabic(doc, line),
          cell.x + cell.width - cell.padding("right"),
          cell.y + cell.padding("top") + index * lineHeight,
          { align: "right", baseline: "top", ...RIGHT_TO_LEFT }
        );
      });
    },
  };
}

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
    `${question.number}. ${question.questionText || labels.missingQuestion}`,
    question.studentAnswer || labels.notAnswered,
    question.correctAnswer || labels.notAvailable,
  ]);

  const doc = new jsPDF();
  const usesArabicFont =
    isRtl || ARABIC_SCRIPT.test([summary.title, user?.name, ...questionRows.flat()].join(" "));
  if (usesArabicFont) await embedArabicFont(doc);
  const cellStyles = {
    ...(usesArabicFont && { font: ARABIC_FONT, fontStyle: "normal" }),
    ...(isRtl && { halign: "right" }),
  };
  // A right-to-left table starts with its first column on the right.
  const inReadingOrder = (cells) => (isRtl ? cells.toReversed() : cells);

  const write = (text, x, y, size, color, options) => {
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const isRtlText = isRtl && ARABIC_SCRIPT.test(text);
    doc.text(shapeArabic(doc, text), x, y, { ...(isRtlText && RIGHT_TO_LEFT), ...options });
  };
  const writeLine = (text, y, size, color) =>
    write(text, isRtl ? 195 : 15, y, size, color, isRtl ? { align: "right" } : undefined);

  doc.setFillColor(...BRAND);
  doc.rect(0, 0, 210, 40, "F");
  writeLine(`Gradewise AI - ${labels.heading}`, 25, 22, [255, 255, 255]);

  writeLine(`${labels.assessment}: ${summary.title}`, 55, 16, BLACK);
  // Brackets around Latin text are misplaced in a right-to-left line.
  const name = user?.name || labels.student;
  const email = user?.email || "";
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
    ...rightToLeftCells(doc),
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
      ...rightToLeftCells(doc),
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
