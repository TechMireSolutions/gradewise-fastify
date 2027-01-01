import PDFDocument from "pdfkit";
import type { Writable } from "stream";
import type { PaperQuestion, PhysicalPaperOptions } from "./pdf/types.js";
import { createPaperContext, type PaperContext } from "./pdf/text-context.js";
import { COLUMN_GAP, getColumnCount, getMargins } from "./pdf/layout.js";
import { renderHeader, versionLabel } from "./pdf/header.js";
import { renderQuestionSections, type Measure } from "./pdf/questions.js";
import { renderAnswerKey, renderPageNumbers } from "./pdf/answer-key.js";
import { renderMarksTable } from "./pdf/marks-table.js";
import { renderAnswerSheet } from "./pdf/answer-sheet.js";
import { buildPaperVersion } from "./pdf/versions.js";
import { validateAndProcessPdf } from "./pdf/validate.js";

export type { PhysicalPaperOptions, PaperQuestion };
export { validateAndProcessPdf };

/**
 * Creates the document, lets `draw` fill it, numbers the pages and sends it to the
 * stream. Returns the characters and formula code that could not be printed.
 */
function writePdf(
  options: PhysicalPaperOptions,
  columns: number,
  outputStream: Writable,
  footer: (ctx: PaperContext) => string | null,
  draw: (ctx: PaperContext) => void
): string[] {
  const doc = new PDFDocument({
    size: options.pageSize,
    margins: getMargins(options.pageSize, columns),
    bufferPages: true,
    info: { Title: options.subjectName, Author: options.teacherName },
  });
  doc.on("error", (err) => outputStream.destroy(err));
  doc.pipe(outputStream);

  const ctx = createPaperContext(doc, options);
  draw(ctx);
  renderPageNumbers(ctx, footer(ctx));
  doc.end();
  return [...ctx.problems];
}

/** Measures on a page that is never printed, as wide as one column and practically endless. */
function createMeasure(options: PhysicalPaperOptions, columnWidth: number): Measure {
  const doc = new PDFDocument({ size: [columnWidth, 100_000], margin: 0 });
  const ctx = createPaperContext(doc, options);
  return (draw) => {
    doc.y = 0;
    draw(ctx);
    return doc.y;
  };
}

/** Writes one version of the paper for students, without any answers. */
export function generatePhysicalPaperPdf(options: PhysicalPaperOptions, outputStream: Writable): string[] {
  const columns = getColumnCount(options);
  const footer = (ctx: PaperContext) => versionLabel(ctx, options.versionCount, options.version);

  return writePdf(options, columns, outputStream, footer, (ctx) => {
    const sections = buildPaperVersion(options.questions, options.version ?? 0, ctx.lbl, options.sectionAttempts, options.passages);
    const watermark = options.watermark?.trim();
    if (watermark) {
      ctx.stamp(watermark);
      ctx.doc.on("pageAdded", () => ctx.stamp(watermark));
    }
    renderHeader(ctx, options);
    if (options.showMarksTable) renderMarksTable(ctx, sections, options.totalMarks);
    ctx.flow.startColumns({ columns, gap: COLUMN_GAP, rtl: ctx.isRTL, divider: true });
    renderQuestionSections(ctx, createMeasure(options, ctx.flow.width), sections, options);
    if (options.includeAnswerSheet) renderAnswerSheet(ctx, sections, options);
  });
}

/** Writes the answers to every version, each starting on its own page. */
export function generateAnswerKeyPdf(options: PhysicalPaperOptions, outputStream: Writable): string[] {
  return writePdf(options, 1, outputStream, () => null, (ctx) => {
    for (let version = 0; version < (options.versionCount ?? 1); version++) {
      if (version > 0) ctx.flow.nextPage();
      // An answer sheet leaves its own columns behind.
      ctx.flow.startColumns({});
      const sections = buildPaperVersion(options.questions, version, ctx.lbl, options.sectionAttempts, options.passages);
      renderAnswerKey(ctx, sections, { ...options, version });
      if (options.includeAnswerSheet) renderAnswerSheet(ctx, sections, { ...options, version }, { filled: true });
    }
  });
}
