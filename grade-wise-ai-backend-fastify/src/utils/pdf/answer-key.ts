import { drawLine, ensureRoom } from "./layout.js";
import type { LangLabels, PhysicalPaperOptions } from "./types.js";
import type { PdfTextContext } from "./text-context.js";
import { toNativeDigits, isRtlText } from "./rtl-text.js";

export interface AnswerKeyEntry {
  num: number;
  answer: string;
}

function formatAnswerDisplay(raw: string): string {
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
  drawLine(doc, contentLeft, contentLeft + contentWidth, doc.y, { lineWidth: 0.75 });
  doc.moveDown(0.8);

  doc.fontSize(bodyFontSize);
  for (const entry of answerKeyEntries) {
    ensureRoom(doc, doc.currentLineHeight() + 10);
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
