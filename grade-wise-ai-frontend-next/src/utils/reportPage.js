import { getLoadedSettings } from "../lib/publicSettings.js";
import { getCellHooks, setReportFonts, writeText } from "./reportText.js";

export const BRAND = [67, 24, 255];
export const BLACK = [0, 0, 0];
export const GRAY = [100, 100, 100];

/**
 * A new PDF with the title bar and the helpers that every report uses. `text` is all the text that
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

  /** Returns where the table ends. */
  const addTable = ({ headColor = BRAND, styles, head, body, ...options }) => {
    autoTable(doc, {
      head: [inReadingOrder(head)],
      body: body.map(inReadingOrder),
      styles: { ...styles, ...cellStyles },
      headStyles: { fillColor: headColor, ...cellStyles },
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

  doc.setFillColor(...BRAND);
  doc.rect(0, 0, 210, 40, "F");
  writeLine(`${siteName} - ${heading}`, 25, 22, [255, 255, 255]);
  return { doc, inReadingOrder, writeLine, addTable, finish };
}
