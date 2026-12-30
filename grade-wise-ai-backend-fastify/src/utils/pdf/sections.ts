import { alignMatchingColumns } from "../../modules/assessments/matching-pairs.js";
import type { LangLabels, PaperQuestion, PhysicalPaperOptions } from "./types.js";
import { isRtlText, toNativeDigits, type PdfTextContext } from "./rtl.js";

const SECTION_TYPE_ORDER = [
  "multiple_choice",
  "true_false",
  "fill_in_the_blank",
  "short_answer",
  "matching",
] as const;

interface SectionGroup {
  typeKey: string;
  questions: PaperQuestion[];
  showHeader: boolean;
}

export interface AnswerKeyEntry {
  num: number;
  answer: string;
}

export function resolveMatchingColumns(
  q: PaperQuestion
): { leftItems: string[]; rightItems: string[] } {
  let leftItems = q.leftItems ?? [];
  let rightItems = q.rightItems ?? [];
  let correctAnswer: string | undefined = q.correctAnswer;
  if (q.options && q.options.length === 1) {
    try {
      const parsed = JSON.parse(q.options[0] ?? "") as {
        leftItems?: unknown[];
        rightItems?: unknown[];
        left_items?: unknown[];
        right_items?: unknown[];
        correctAnswer?: string;
        correct_answer?: string;
      };
      const parsedLeft = parsed.leftItems ?? parsed.left_items;
      const parsedRight = parsed.rightItems ?? parsed.right_items;
      if (Array.isArray(parsedLeft) || Array.isArray(parsedRight)) {
        if (leftItems.length === 0 && Array.isArray(parsedLeft)) leftItems = parsedLeft.map(String);
        if (rightItems.length === 0 && Array.isArray(parsedRight)) {
          rightItems = parsedRight.map(String);
        }
      }
      correctAnswer = correctAnswer ?? parsed.correctAnswer ?? parsed.correct_answer;
    } catch {
      // Ignore non-JSON option strings
    }
  }
  const aligned = alignMatchingColumns(leftItems, rightItems, correctAnswer);
  return { leftItems: aligned.leftItems, rightItems: aligned.rightItems };
}

export function formatUnknownTypeTitle(typeKey: string): string {
  return typeKey
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatAnswerDisplay(raw: string): string {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return Object.entries(parsed as Record<string, unknown>)
        .map(([k, v]) => `${k} -> ${String(v)}`)
        .join(" | ");
    }
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (Array.isArray(item) && item.length >= 2) {
            return `${String(item[0])} -> ${String(item[1])}`;
          }
          if (item && typeof item === "object") {
            return Object.entries(item as Record<string, unknown>)
              .map(([k, v]) => `${k} -> ${String(v)}`)
              .join(", ");
          }
          return String(item);
        })
        .join(" | ");
    }
  } catch {
    // Plain text answer
  }
  return raw;
}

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
      doc
        .save()
        .lineWidth(0.6)
        .moveTo(rightColX, lineY)
        .lineTo(rightColX + rightColWidth - nameLabelWidth, lineY)
        .stroke()
        .restore();

      printRTLText(rollLabel, contentLeft, studentY, { width: leftColWidth, align: "right" });
      doc
        .save()
        .lineWidth(0.6)
        .moveTo(contentLeft, lineY)
        .lineTo(contentLeft + leftColWidth - rollLabelWidth, lineY)
        .stroke()
        .restore();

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
      doc
        .save()
        .lineWidth(0.6)
        .moveTo(contentLeft + nameLabelWidth, lineY)
        .lineTo(contentLeft + leftColWidth, lineY)
        .stroke()
        .restore();

      doc.text(lbl.rollNo, rightColX, studentY, { width: rightColWidth, align: "left" });
      doc
        .save()
        .lineWidth(0.6)
        .moveTo(rightColX + rollLabelWidth, lineY)
        .lineTo(rightColX + rightColWidth, lineY)
        .stroke()
        .restore();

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

export function renderQuestionSections(
  doc: PDFKit.PDFDocument,
  ctx: PdfTextContext,
  lbl: LangLabels,
  options: PhysicalPaperOptions
): AnswerKeyEntry[] {
  const {
    bodyFontSize,
    optionFontSize,
    questions,
    groupBySection = true,
    showMarksPerQuestion = true,
    shortAnswerLines = 2,
  } = options;
  const {
    isRTL,
    isUrdu,
    fontLoaded,
    langKey,
    contentLeft,
    contentWidth,
    applyFont,
    useEnglish,
    printRTLText,
  } = ctx;
  const optionFontSizeFinal = Math.max(7, optionFontSize ?? bodyFontSize - 1);

  const sections: SectionGroup[] = [];
  if (groupBySection) {
    const groupedByType = new Map<string, PaperQuestion[]>();
    for (const q of questions) {
      const typeKey = (q.questionType || "multiple_choice").toLowerCase();
      const list = groupedByType.get(typeKey) ?? [];
      list.push(q);
      groupedByType.set(typeKey, list);
    }

    const orderedTypes: string[] = [
      ...SECTION_TYPE_ORDER.filter((t) => groupedByType.has(t)),
      ...Array.from(groupedByType.keys()).filter(
        (t) => !(SECTION_TYPE_ORDER as readonly string[]).includes(t)
      ),
    ];

    for (const typeKey of orderedTypes) {
      const list = groupedByType.get(typeKey) ?? [];
      if (list.length > 0) {
        sections.push({ typeKey, questions: list, showHeader: true });
      }
    }
  } else if (questions.length > 0) {
    sections.push({ typeKey: "all", questions, showHeader: false });
  }

  let sequentialNumber = 1;
  const answerKeyEntries: AnswerKeyEntry[] = [];

  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const section = sections[sIdx]!;
    const sectionQuestions = section.questions;
    if (sectionQuestions.length === 0) continue;

    if (section.showHeader) {
      // Ensure section header is not orphaned at the bottom of a page
      if (doc.y + 100 > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
      }

      const sectionLetter = lbl.sectionLetters[sIdx] ?? String(sIdx + 1);
      const sectionTitle =
        lbl.sectionTitles[section.typeKey] ?? formatUnknownTypeTitle(section.typeKey);
      const sectionMarks = sectionQuestions.reduce((sum, item) => sum + Number(item.marks || 0), 0);

      applyFont(true);
      doc.fontSize(bodyFontSize + 2);
      if (isRTL && fontLoaded) {
        const marksText = `(${toNativeDigits(sectionMarks, langKey)} ${lbl.marks})`;
        printRTLText(`${lbl.sectionPrefix} ${sectionLetter}: ${sectionTitle} ${marksText}`, {
          align: "right",
        });
      } else {
        useEnglish(true);
        doc.text(
          `Section ${sectionLetter}: ${sectionTitle}  (${sectionMarks} marks)`,
          contentLeft,
          doc.y,
          { align: "left", width: contentWidth }
        );
      }

      doc.moveDown(0.25);
      doc
        .save()
        .lineWidth(0.75)
        .moveTo(contentLeft, doc.y)
        .lineTo(contentLeft + contentWidth, doc.y)
        .stroke()
        .restore();
      doc.moveDown(0.7);
    }

    for (const q of sectionQuestions) {
      const qNum = sequentialNumber++;
      const typeKey = (q.questionType || "multiple_choice").toLowerCase();
      if (q.correctAnswer && q.correctAnswer.trim()) {
        answerKeyEntries.push({ num: qNum, answer: q.correctAnswer.trim() });
      }
      const matchingCols = typeKey === "matching" ? resolveMatchingColumns(q) : null;
      const optionList =
        typeKey === "true_false" && (!q.options || q.options.length === 0)
          ? lbl.trueFalseOptions
          : typeKey === "matching"
            ? undefined
            : q.options;

      const clampedShortLines = Math.max(0, Math.min(8, Math.round(shortAnswerLines)));
      const extraRows = matchingCols
        ? Math.max(matchingCols.leftItems.length, matchingCols.rightItems.length) + 1
        : typeKey === "short_answer"
          ? clampedShortLines
          : optionList?.length || 0;

      const rowHeight = optionFontSizeFinal + (isUrdu ? 14 : 8);
      const estQuestionHeight = 32 + extraRows * rowHeight + 24;

      if (doc.y + estQuestionHeight > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
      }

      applyFont(true);
      doc.fontSize(bodyFontSize);

      const cleanQuestionText = (q.questionText || "")
        .replace(
          /^(?:Q\d+[:.]?|Question\s*\d+[:.]?|سوال\s*[\d\u0660-\u0669\u06F0-\u06F9]+[:.]?|السؤال\s*[\d\u0660-\u0669\u06F0-\u06F9]+[:.]?|[\d\u0660-\u0669\u06F0-\u06F9]+[:.-])\s*/i,
          ""
        )
        .replace(/\s*\(\s*\d+\s*(?:marks?|mark|علامات?|علامة|نمبر|نمره)?\s*\)\s*$/i, "")
        .trim();

      if (isRTL && fontLoaded) {
        const localizedNum = toNativeDigits(qNum, langKey);
        const marksSuffix = showMarksPerQuestion
          ? ` (${toNativeDigits(q.marks, langKey)} ${lbl.marks})`
          : "";
        const questionFullText = `${lbl.question} ${localizedNum}: ${cleanQuestionText}${marksSuffix}`;
        printRTLText(questionFullText, { align: "right" });
      } else {
        useEnglish(true);
        const marksSuffix = showMarksPerQuestion ? `  (${q.marks} marks)` : "";
        doc.text(`Q${qNum}. ${cleanQuestionText}${marksSuffix}`, contentLeft, doc.y, {
          align: "left",
          width: contentWidth,
        });
      }

      if (
        typeKey === "matching" &&
        matchingCols &&
        (matchingCols.leftItems.length > 0 || matchingCols.rightItems.length > 0)
      ) {
        doc.moveDown(0.3);
        // Full-width single-line pairs: narrow prompt column (~35%) and wide
        // answer column (~65%) so long A/B/C/D entries reach the page edge.
        const leftColWidth = contentWidth * 0.35 - 6;
        const rightColWidth = contentWidth * 0.65 - 6;
        const leftColX = isRTL ? contentLeft + contentWidth * 0.65 + 6 : contentLeft;
        const rightColX = isRTL ? contentLeft : contentLeft + contentWidth * 0.35 + 6;

        applyFont(true);
        doc.fontSize(optionFontSizeFinal);
        const headerY = doc.y;
        if (isRTL && fontLoaded) {
          printRTLText(lbl.columnA, leftColX, headerY, { width: leftColWidth, align: "right" });
          printRTLText(lbl.columnB, rightColX, headerY, { width: rightColWidth, align: "right" });
          doc.y = Math.max(doc.y, headerY + doc.currentLineHeight() + 4);
        } else {
          useEnglish(true);
          doc.text(lbl.columnA, leftColX, headerY, { width: leftColWidth, align: "left" });
          doc.text(lbl.columnB, rightColX, headerY, { width: rightColWidth, align: "left" });
          doc.y = Math.max(doc.y, headerY + doc.currentLineHeight() + 4);
        }

        const pairCount = Math.max(matchingCols.leftItems.length, matchingCols.rightItems.length);
        applyFont(false);
        doc.fontSize(optionFontSizeFinal);

        for (let i = 0; i < pairCount; i++) {
          if (doc.y + doc.currentLineHeight() + 6 > doc.page.height - doc.page.margins.bottom) {
            doc.addPage();
          }
          const rowY = doc.y;
          const leftVal = matchingCols.leftItems[i];
          const rightVal = matchingCols.rightItems[i];
          const optLetter = lbl.options[i] ?? String.fromCharCode(65 + i);

          if (isRTL && fontLoaded) {
            if (leftVal) {
              printRTLText(`${toNativeDigits(i + 1, langKey)}. ${leftVal}`, leftColX, rowY, {
                width: leftColWidth,
                align: "right",
              });
            }
            const afterLeftY = doc.y;
            if (rightVal) {
              printRTLText(`${optLetter}. ${rightVal}`, rightColX, rowY, {
                width: rightColWidth,
                align: "right",
              });
            }
            doc.y = Math.max(afterLeftY, doc.y, rowY + doc.currentLineHeight() + 4);
          } else {
            useEnglish(false);
            if (leftVal) {
              doc.text(`${i + 1}. ${leftVal}`, leftColX, rowY, {
                width: leftColWidth,
                align: "left",
              });
            }
            const afterLeftY = doc.y;
            if (rightVal) {
              doc.text(`${optLetter}. ${rightVal}`, rightColX, rowY, {
                width: rightColWidth,
                align: "left",
              });
            }
            doc.y = Math.max(afterLeftY, doc.y, rowY + doc.currentLineHeight() + 4);
          }
        }
      } else if (optionList && optionList.length > 0) {
        doc.moveDown(0.15);
        applyFont(false);
        doc.fontSize(optionFontSizeFinal);
        for (let i = 0; i < optionList.length; i++) {
          const optLabel = lbl.options[i] ?? String.fromCharCode(65 + i);
          const optionVal = optionList[i] || "";
          if (isRTL && fontLoaded) {
            printRTLText(`${optLabel}.  ${optionVal}`, { align: "right" });
          } else {
            useEnglish(false);
            doc.text(`   ${optLabel}. ${optionVal}`, contentLeft, doc.y, {
              align: "left",
              width: contentWidth,
            });
          }
        }
      } else if (typeKey === "short_answer") {
        // Leave clean writing lines for short-answer questions on physical paper
        const lineCount = Math.max(0, Math.min(8, Math.round(shortAnswerLines)));
        if (lineCount > 0) {
          doc.moveDown(0.5);
          const lineSpacing = Math.max(18, bodyFontSize * 1.6);
          for (let l = 0; l < lineCount; l++) {
            if (doc.y + lineSpacing > doc.page.height - doc.page.margins.bottom) {
              doc.addPage();
            }
            doc.y += lineSpacing * 0.6;
            doc
              .save()
              .lineWidth(0.4)
              .dash(2, { space: 2 })
              .moveTo(contentLeft, doc.y)
              .lineTo(contentLeft + contentWidth, doc.y)
              .stroke()
              .undash()
              .restore();
            doc.y += lineSpacing * 0.4;
          }
        }
      }

      doc.moveDown(0.9);
    }

    doc.moveDown(0.6);
  }

  return answerKeyEntries;
}

export function renderAnswerKey(
  doc: PDFKit.PDFDocument,
  ctx: PdfTextContext,
  lbl: LangLabels,
  options: PhysicalPaperOptions,
  answerKeyEntries: AnswerKeyEntry[]
): void {
  const { subjectName, headerFontSize, bodyFontSize } = options;
  const {
    isRTL,
    fontLoaded,
    fallbackRtlFontLoaded,
    langKey,
    contentLeft,
    contentWidth,
    applyFont,
    useEnglish,
    printRTLText,
  } = ctx;

  doc.addPage();
  applyFont(true);
  doc.fontSize(headerFontSize + 2);
  printRTLText(`${subjectName} — ${lbl.answerKeyTitle}`, { align: "center" });
  doc.moveDown(0.4);
  doc
    .save()
    .lineWidth(0.75)
    .moveTo(contentLeft, doc.y)
    .lineTo(contentLeft + contentWidth, doc.y)
    .stroke()
    .restore();
  doc.moveDown(0.8);

  doc.fontSize(bodyFontSize);
  for (const entry of answerKeyEntries) {
    if (doc.y + doc.currentLineHeight() + 10 > doc.page.height - doc.page.margins.bottom) {
      doc.addPage();
    }
    const displayAnswer = formatAnswerDisplay(entry.answer);
    if (isRTL && fontLoaded) {
      applyFont(false);
      const localizedNum = toNativeDigits(entry.num, langKey);
      printRTLText(`${lbl.question} ${localizedNum}: ${displayAnswer}`, { align: "right" });
    } else if (fallbackRtlFontLoaded && isRtlText(displayAnswer)) {
      printRTLText(`Q${entry.num}. ${displayAnswer}`, { align: "left" });
    } else {
      useEnglish(true);
      doc.text(`Q${entry.num}. `, contentLeft, doc.y, { continued: true, align: "left" });
      useEnglish(false);
      doc.text(displayAnswer, { align: "left", width: contentWidth });
    }
    doc.moveDown(0.35);
  }
}

export function renderPageNumbers(
  doc: PDFKit.PDFDocument,
  ctx: PdfTextContext,
  lbl: LangLabels
): void {
  const { isRTL, fontLoaded, langKey, contentLeft, contentWidth, applyFont, useEnglish, printRTLText } = ctx;
  const range = doc.bufferedPageRange();
  const totalPages = range.count;
  for (let p = 0; p < totalPages; p++) {
    doc.switchToPage(range.start + p);
    const prevBottomMargin = doc.page.margins.bottom;
    const savedY = doc.y;
    doc.page.margins.bottom = 0;
    const footerY = doc.page.height - 32;
    doc.fontSize(9);
    if (isRTL && fontLoaded) {
      applyFont(false);
      const pageStr = `${lbl.pageLabel} ${toNativeDigits(p + 1, langKey)} ${lbl.ofLabel} ${toNativeDigits(totalPages, langKey)}`;
      printRTLText(pageStr, contentLeft, footerY, {
        width: contentWidth,
        align: "center",
      });
    } else {
      useEnglish(false);
      doc.text(`${lbl.pageLabel} ${p + 1} ${lbl.ofLabel} ${totalPages}`, contentLeft, footerY, {
        width: contentWidth,
        align: "center",
        lineBreak: false,
      });
    }
    doc.page.margins.bottom = prevBottomMargin;
    doc.y = savedY;
  }
}
