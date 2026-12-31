import type { PaperContext, Wording } from "./text-context.js";
import type { PrintedSection } from "./versions.js";

/** Cells of the marks table by row, the names of the rows first. */
export const getMarksRows = ({ lbl, digits }: Wording, sections: PrintedSection[], totalMarks: number): string[][] => [
  [lbl.sectionPrefix, ...sections.map((_, index) => lbl.sectionLetters[index] ?? String(index + 1)), lbl.marksSum],
  [lbl.marksRow, ...sections.map((section) => digits(section.marks)), digits(totalMarks)],
  [lbl.marksGiven, ...sections.map(() => ""), ""],
];

/** A table with a row of empty boxes in which the teacher writes the marks given. */
export function renderMarksTable(ctx: PaperContext, sections: PrintedSection[], totalMarks: number): void {
  const { doc, flow, isRTL, sizes, print, setFont, widthOf } = ctx;
  const rows = getMarksRows(ctx, sections, totalMarks);

  setFont(sizes.option, true);
  const height = Math.max(22, doc.currentLineHeight(true) + 8);
  const labelWidth = Math.max(...rows.map(([label]) => widthOf(label!))) + 16;
  const cellWidth = Math.min(80, (flow.width - labelWidth) / (sections.length + 1));
  const width = labelWidth + cellWidth * (sections.length + 1);
  const left = isRTL ? flow.width - width : 0;

  flow.ensure(height * rows.length);
  const top = doc.y;
  doc.save().lineWidth(0.6);
  rows.forEach((cells, row) => {
    let from = 0;
    cells.forEach((cell, column) => {
      const cellSize = column === 0 ? labelWidth : cellWidth;
      const offset = left + (isRTL ? width - from - cellSize : from);
      const y = top + row * height;
      doc.rect(flow.left + offset, y, cellSize, height).stroke();
      if (cell) {
        setFont(sizes.option, row === 0 || column === 0);
        const textTop = y + (height - doc.currentLineHeight(true)) / 2;
        print(cell, { size: sizes.option, bold: row === 0 || column === 0, offset, width: cellSize, y: textTop, align: "center" });
      }
      from += cellSize;
    });
  });
  doc.restore();
  doc.y = top + height * rows.length + 12;
}
