import { getLoadedSettings } from "../lib/publicSettings.js";
import { getCellHooks, setReportFonts, writeText } from "./reportText.js";

/** The ink blue of the app's light theme. */
export const BRAND = [31, 78, 121];
export const BLACK = [0, 0, 0];
export const GRAY = [100, 100, 100];

/**
 * A new PDF with its heading and the helpers that every report uses. `text` is all the text that
 * may need another font. `isRtl` lays the page out from the right.
 */
export async function createReport({ text, isRtl = false, heading }) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF();
  const { siteName } = getLoadedSettings().contact;
  const font = await setReportFonts(doc, `${siteName} ${text}`, isRtl);
  const cellStyles = {
    ...(font && { font, fontStyle: "normal" }),
    ...(isRtl && { halign: "right" }),
  };
  // A right-to-left table starts with its first column on the right.
  const inReadingOrder = (cells) => (isRtl ? cells.toReversed() : cells);

  const write = (line, x, y, size, color, options) => {
    doc.setFontSize(size);
    doc.setTextColor(...color);
    writeText(doc, line, x, y, options);
  };
  const writeLine = (line, y, size, color) =>
    write(line, isRtl ? 195 : 15, y, size, color, isRtl ? { align: "right" } : undefined);

  /** Returns where the table ends. Without `head` it is a plain list. `cellWidths` in reading order. */
  const addTable = ({ styles, head, body, cellWidths, ...options }) => {
    autoTable(doc, {
      head: head && [inReadingOrder(head)],
      body: body.map(inReadingOrder),
      styles: { ...styles, ...cellStyles },
      headStyles: { fillColor: BRAND, ...cellStyles },
      ...(!head && { theme: "plain" }),
      ...(cellWidths && { columnStyles: Object.fromEntries(inReadingOrder(cellWidths).map((cellWidth, column) => [column, { cellWidth }])) }),
      ...options,
      ...getCellHooks(doc),
    });
    return doc.lastAutoTable.finalY;
  };

  /** Numbers the pages and saves the file. */
  const finish = (labels, fileName) => {
    const pageCount = doc.internal.getNumberOfPages();
    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page);
      write(`${labels.page} ${page} ${labels.of} ${pageCount} - ${labels.generatedBy.replace("{site}", siteName)}`, 105, 290, 10, [150, 150, 150], { align: "center" });
    }
    doc.save(fileName);
  };

  writeLine(siteName, 17, 11, GRAY);
  writeLine(heading, 27, 20, BRAND);
  doc.setDrawColor(...BRAND);
  doc.line(15, 32, 195, 32);
  return { doc, write, writeLine, addTable, finish };
}
