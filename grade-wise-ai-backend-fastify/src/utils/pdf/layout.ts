/** Starts a new page unless `height` points still fit above the bottom margin. */
export function ensureRoom(doc: PDFKit.PDFDocument, height: number): void {
  if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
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
