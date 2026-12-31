/** What stands under a question's text: choices, matching columns or lines to write on. */
import { drawLine } from "./layout.js";
import { optionLetter, type PrintedMatchingColumns } from "./matching-columns.js";
import type { PaperContext } from "./text-context.js";

/** Numbers of choices per row to try, widest first. */
const ROW_CHOICES: Record<number, number[]> = { 2: [2], 3: [3], 4: [4, 2] };

/** How many choices to put side by side, so that the widest still fits. */
export function getOptionsPerRow(options: string[], widest: number, width: number): number {
  if (options.some((option) => option.includes("\n"))) return 1;
  return (ROW_CHOICES[options.length] ?? [4, 2]).find((count) => widest * count <= width) ?? 1;
}

/** Prints short choices side by side when they all fit, otherwise one per line. */
export function renderOptions(ctx: PaperContext, options: string[]): void {
  const { doc, flow, isRTL, lbl, sizes, setFont, widthOf, print } = ctx;
  const indent = 12;
  const width = flow.width - indent;
  const labels = options.map((option, index) => `${optionLetter(lbl, index)}. ${option}`);

  setFont(sizes.option);
  const widest = Math.max(...labels.map(widthOf)) + 10;
  const perRow = getOptionsPerRow(options, widest, width);
  const cellWidth = width / perRow;

  for (let start = 0; start < labels.length; start += perRow) {
    setFont(sizes.option);
    flow.ensure(doc.currentLineHeight(true));
    const y = doc.y;
    let bottom = y;
    labels.slice(start, start + perRow).forEach((label, index) => {
      const position = isRTL ? perRow - 1 - index : index;
      const offset = position * cellWidth + (isRTL ? 0 : indent);
      print(label, { size: sizes.option, offset, width: cellWidth, y: perRow > 1 ? y : undefined });
      bottom = Math.max(bottom, doc.y);
    });
    if (perRow > 1) doc.y = bottom;
  }
}

/** Prints the two columns of a matching question. The second has the longer entries. */
export function renderMatching(ctx: PaperContext, { leftItems, rightItems }: PrintedMatchingColumns): void {
  const { doc, flow, isRTL, lbl, sizes, digits, setFont, print } = ctx;
  const gap = 12;
  const leftWidth = (flow.width - gap) * 0.4;
  const rightWidth = flow.width - gap - leftWidth;
  const leftOffset = isRTL ? rightWidth + gap : 0;
  const rightOffset = isRTL ? 0 : leftWidth + gap;

  const printPair = (left: string | undefined, right: string | undefined, bold = false) => {
    setFont(sizes.option, bold);
    flow.ensure(doc.currentLineHeight(true));
    const y = doc.y;
    let bottom = y;
    if (left) {
      print(left, { size: sizes.option, bold, offset: leftOffset, width: leftWidth, y });
      bottom = doc.y;
    }
    if (right) print(right, { size: sizes.option, bold, offset: rightOffset, width: rightWidth, y });
    doc.y = Math.max(bottom, doc.y) + 2;
  };

  printPair(lbl.columnA, lbl.columnB, true);
  for (let i = 0; i < Math.max(leftItems.length, rightItems.length); i++) {
    const left = leftItems[i];
    const right = rightItems[i];
    printPair(left && `${digits(i + 1)}. ${left}`, right && `${optionLetter(lbl, i)}. ${right}`);
  }
}

/** Dotted lines to write a short answer on. */
export function renderWritingLines(ctx: PaperContext, count: number): void {
  const { doc, flow, sizes } = ctx;
  const spacing = Math.max(20, sizes.body * 1.9);
  for (let i = 0; i < count; i++) {
    flow.ensure(spacing);
    doc.y += spacing;
    drawLine(doc, flow.left, flow.left + flow.width, doc.y, { lineWidth: 0.4, dashed: true });
  }
  if (count > 0) doc.y += 4;
}
