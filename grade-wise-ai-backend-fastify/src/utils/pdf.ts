import PDFDocument from "pdfkit";
import type { Writable } from "stream";
import {
  LABELS,
  type LangLabels,
  type PaperQuestion,
  type PhysicalPaperOptions,
} from "./pdf/types.js";
import { createPdfTextContext } from "./pdf/text-context.js";
import { renderHeaderAndMetadata } from "./pdf/header.js";
import { renderQuestionSections } from "./pdf/questions.js";
import { renderAnswerKey, renderPageNumbers } from "./pdf/answer-key.js";
import { validateAndProcessPdf } from "./pdf/validate.js";

export type { PhysicalPaperOptions, PaperQuestion };
export { validateAndProcessPdf };

export function generatePhysicalPaperPdf(
  options: PhysicalPaperOptions,
  outputStream: Writable
): void {
  const {
    pageSize,
    bodyFontSize,
    language = "en",
    includeAnswerKey = true,
    showPageNumbers = true,
  } = options;

  const doc = new PDFDocument({
    size: pageSize,
    margins: { top: 50, bottom: 55, left: 60, right: 60 },
    bufferPages: showPageNumbers,
  });

  doc.on("error", (err) => {
    outputStream.destroy(err);
  });

  doc.pipe(outputStream);

  const ctx = createPdfTextContext(doc, language, bodyFontSize);
  const lbl: LangLabels = LABELS[ctx.langKey] ?? LABELS.en!;

  renderHeaderAndMetadata(doc, ctx, lbl, options);
  const answerKeyEntries = renderQuestionSections(doc, ctx, lbl, options);

  if (includeAnswerKey && answerKeyEntries.length > 0) {
    renderAnswerKey(doc, ctx, lbl, options, answerKeyEntries);
  }

  if (showPageNumbers) {
    renderPageNumbers(doc, ctx, lbl);
  }

  doc.end();
}
