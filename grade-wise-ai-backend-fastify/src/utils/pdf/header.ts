import { drawLine } from "./layout.js";
import type { LangLabels, PhysicalPaperOptions } from "./types.js";
import type { PdfTextContext } from "./text-context.js";
import { toNativeDigits } from "./rtl-text.js";

export function renderHeaderAndMetadata(
  doc: PDFKit.PDFDocument,
  ctx: PdfTextContext,
  lbl: LangLabels,
  options: PhysicalPaperOptions
): void {
  const {
    instituteName,
    teacherName,
    subjectName,
    paperDate,
    paperTime,
    paperDuration,
    totalMarks,
    notes,
    headerFontSize,
    bodyFontSize,
    includeStudentInfo = true,
  } = options;
  const {
    isRTL,
    fontLoaded,
    langKey,
    contentLeft,
    contentWidth,
    applyFont,
    useEnglish,
    printRTLText,
  } = ctx;

  // 1. Header (Centered Layout)
  applyFont(true);
  doc.fontSize(headerFontSize + 6);
  printRTLText(instituteName, { align: "center" });

  doc.moveDown(0.35);
  doc.fontSize(headerFontSize + 1);
  printRTLText(`${lbl.subject} ${subjectName}`, { align: "center" });

  doc.moveDown(0.8);

  // 2. Grid Metadata Table
  const startY = doc.y;

  doc.fontSize(bodyFontSize);
  if (isRTL && fontLoaded) {
    const metadataCol = contentWidth / 3;
    applyFont(false);
    // Right col: Teacher
    printRTLText(`${lbl.teacher} ${teacherName}`, contentLeft + 2 * metadataCol, startY, {
      width: metadataCol,
      align: "right",
    });
    const row1Col1Y = doc.y;
    // Center col: Date
    printRTLText(
      `${lbl.date} ${toNativeDigits(paperDate, langKey)}`,
      contentLeft + metadataCol,
      startY,
      { width: metadataCol, align: "center" }
    );
    const row1Col2Y = doc.y;
    // Left col: Time
    printRTLText(`${lbl.time} ${toNativeDigits(paperTime, langKey)}`, contentLeft, startY, {
      width: metadataCol,
      align: "left",
    });

    const nextY = Math.max(row1Col1Y, row1Col2Y, doc.y, startY + doc.currentLineHeight() + 6);
    applyFont(false);
    // Right col: Total Marks
    const displayTotalMarks = toNativeDigits(totalMarks, langKey);
    printRTLText(`${lbl.total} ${displayTotalMarks}`, contentLeft + contentWidth / 2, nextY, {
      width: contentWidth / 2,
      align: "right",
    });
    const row2Col1Y = doc.y;
    // Left col: Duration
    printRTLText(`${lbl.duration} ${toNativeDigits(paperDuration, langKey)}`, contentLeft, nextY, {
      width: contentWidth / 2,
      align: "left",
    });
    doc.y = Math.max(row2Col1Y, doc.y, nextY + doc.currentLineHeight()) + 6;
  } else {
    useEnglish();
    const metadataCol = contentWidth / 3;
    doc.text(`${lbl.teacher} ${teacherName}`, contentLeft, startY, {
      width: metadataCol,
      align: "left",
    });
    const row1Col1Y = doc.y;
    doc.text(`${lbl.date} ${paperDate}`, contentLeft + metadataCol, startY, {
      width: metadataCol,
      align: "center",
    });
    const row1Col2Y = doc.y;
    doc.text(`${lbl.time} ${paperTime}`, contentLeft + 2 * metadataCol, startY, {
      width: metadataCol,
      align: "right",
    });

    const nextY = Math.max(row1Col1Y, row1Col2Y, doc.y, startY + doc.currentLineHeight() + 6);
    doc.text(`${lbl.total} ${totalMarks}`, contentLeft, nextY, {
      width: contentWidth / 2,
      align: "left",
    });
    const row2Col1Y = doc.y;
    doc.text(`${lbl.duration} ${paperDuration}`, contentLeft + contentWidth / 2, nextY, {
      width: contentWidth / 2,
      align: "right",
    });
    doc.y = Math.max(row2Col1Y, doc.y, nextY + doc.currentLineHeight()) + 6;
  }

  if (includeStudentInfo) {
    doc.moveDown(0.5);
    const studentY = doc.y;
    doc.fontSize(bodyFontSize - 0.5);
    if (isRTL && fontLoaded) {
      applyFont(false);
      const nameLabel = lbl.studentName;
      const rollLabel = lbl.rollNo;
      const nameLabelWidth = doc.widthOfString(nameLabel) + 8;
      const rollLabelWidth = doc.widthOfString(rollLabel) + 8;
      const rightColX = contentLeft + contentWidth * 0.45;
      const rightColWidth = contentWidth * 0.55;
      const leftColWidth = contentWidth * 0.4;

      printRTLText(nameLabel, rightColX, studentY, { width: rightColWidth, align: "right" });
      const lineY = studentY + doc.currentLineHeight() - 3;
      drawLine(doc, rightColX, rightColX + rightColWidth - nameLabelWidth, lineY, { lineWidth: 0.6 });

      printRTLText(rollLabel, contentLeft, studentY, { width: leftColWidth, align: "right" });
      drawLine(doc, contentLeft, contentLeft + leftColWidth - rollLabelWidth, lineY, { lineWidth: 0.6 });

      doc.y = Math.max(doc.y, studentY + doc.currentLineHeight()) + 6;
    } else {
      useEnglish(false);
      const nameLabelWidth = doc.widthOfString(lbl.studentName) + 8;
      const rollLabelWidth = doc.widthOfString(lbl.rollNo) + 8;
      const leftColWidth = contentWidth * 0.56;
      const rightColX = contentLeft + contentWidth * 0.6;
      const rightColWidth = contentWidth * 0.4;
      const lineY = studentY + doc.currentLineHeight() - 3;

      doc.text(lbl.studentName, contentLeft, studentY, { width: leftColWidth, align: "left" });
      drawLine(doc, contentLeft + nameLabelWidth, contentLeft + leftColWidth, lineY, { lineWidth: 0.6 });

      doc.text(lbl.rollNo, rightColX, studentY, { width: rightColWidth, align: "left" });
      drawLine(doc, rightColX + rollLabelWidth, rightColX + rightColWidth, lineY, { lineWidth: 0.6 });

      doc.y = Math.max(doc.y, studentY + doc.currentLineHeight()) + 6;
    }
  }

  if (notes) {
    doc.moveDown(0.5);
    doc.fontSize(bodyFontSize - 1);
    if (isRTL && fontLoaded) {
      applyFont(false);
      printRTLText(`${lbl.instructions} ${notes}`, { align: "right" });
    } else {
      if (fontLoaded) applyFont(false);
      else doc.font("Helvetica-Oblique");
      printRTLText(`${lbl.instructions} ${notes}`, { align: "left" });
    }
  }

  // 3. Separator
  doc.moveDown(1.1);
  doc.moveTo(contentLeft, doc.y).lineTo(contentLeft + contentWidth, doc.y).stroke();
  doc.moveDown(1.4);
}
