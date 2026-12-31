import type { PhysicalPaperOptions } from "./types.js";

export type LineAlign = "left" | "center" | "right";

/** Where a line `lineWidth` wide starts inside a box that begins at `x`. */
export function alignedX(x: number, boxWidth: number, lineWidth: number, align: LineAlign): number {
  if (align === "right") return x + boxWidth - lineWidth;
  if (align === "center") return x + (boxWidth - lineWidth) / 2;
  return x;
}

interface LineOptions {
  lineWidth: number;
  dashed?: boolean;
}

/** Draws a horizontal line from `x1` to `x2` without changing the document's own line style. */
export function drawLine(
  doc: PDFKit.PDFDocument,
  x1: number,
  x2: number,
  y: number,
  { lineWidth, dashed = false }: LineOptions
): void {
  doc.save().lineWidth(lineWidth);
  if (dashed) doc.dash(2, { space: 2 });
  doc.moveTo(x1, y).lineTo(x2, y).stroke();
  if (dashed) doc.undash();
  doc.restore();
}

/** Points between two columns. */
export const COLUMN_GAP = 22;

/** Columns of a paper: an A5 page is too narrow for two. */
export const getColumnCount = ({ pageSize, columns = 1 }: Pick<PhysicalPaperOptions, "pageSize" | "columns">): number =>
  pageSize === "A5" ? 1 : columns;

export function getMargins(pageSize: PhysicalPaperOptions["pageSize"], columns: number) {
  const side = columns > 1 || pageSize === "A5" ? 38 : 56;
  return { top: 44, bottom: 50, left: side, right: side };
}
