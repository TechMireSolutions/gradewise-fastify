import { ensureRoom, drawLine } from "./layout.js";
import {
  extractMatchingFromOptions,
  alignMatchingColumns,
} from "../../modules/assessments/matching-pairs.js";
import type { PaperQuestion, LangLabels, PhysicalPaperOptions } from "./types.js";
import type { PdfTextContext } from "./text-context.js";
import { toNativeDigits } from "./rtl-text.js";
import type { AnswerKeyEntry } from "./answer-key.js";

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

function resolveMatchingColumns(
  q: PaperQuestion
): { leftItems: string[]; rightItems: string[] } {
  const embedded = q.options?.length === 1 ? extractMatchingFromOptions(q.options) : null;
  const aligned = alignMatchingColumns(
    q.leftItems?.length ? q.leftItems : embedded?.leftItems,
    q.rightItems?.length ? q.rightItems : embedded?.rightItems,
    q.correctAnswer
  );
  return { leftItems: aligned.leftItems, rightItems: aligned.rightItems };
}

function formatUnknownTypeTitle(typeKey: string): string {
  return typeKey
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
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
      ensureRoom(doc, 100);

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
      drawLine(doc, contentLeft, contentLeft + contentWidth, doc.y, { lineWidth: 0.75 });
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

      ensureRoom(doc, estQuestionHeight);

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
          ensureRoom(doc, doc.currentLineHeight() + 6);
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
            ensureRoom(doc, lineSpacing);
            doc.y += lineSpacing * 0.6;
            drawLine(doc, contentLeft, contentLeft + contentWidth, doc.y, {
              lineWidth: 0.4,
              dashed: true,
            });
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
