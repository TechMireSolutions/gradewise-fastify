/** What stands under a question's text: choices, matching columns or lines to write on. */
import type { PaperBody } from "../../modules/assessments/question-types/types.js";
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

/** Empty boxes before the choices, in points: small ones to tick, or one per line with room for a number. */
const BOXES = { tick: 8, number: 13 } as const;
export const BOX_OF_BODY: Partial<Record<PaperBody, keyof typeof BOXES>> = { checkboxes: "tick", order: "number" };

/** Prints short choices side by side when they all fit, otherwise one per line. */
export function renderOptions(ctx: PaperContext, options: string[], box?: keyof typeof BOXES): void {
  const { doc, flow, isRTL, lbl, sizes, setFont, widthOf, print } = ctx;
  const indent = 12;
  const width = flow.width - indent;
  const labels = options.map((option, index) => `${optionLetter(lbl, index)}. ${option}`);

  setFont(sizes.option);
  const boxSize = box ? BOXES[box] : 0;
  const boxWidth = box ? boxSize + 5 : 0;
  const widest = Math.max(...labels.map(widthOf)) + 10 + boxWidth;
  const perRow = box === "number" ? 1 : getOptionsPerRow(options, widest, width);
  const cellWidth = width / perRow;

  for (let start = 0; start < labels.length; start += perRow) {
    setFont(sizes.option);
    const lineHeight = Math.max(doc.currentLineHeight(true), boxSize + 3);
    flow.ensure(lineHeight);
    const y = doc.y;
    // Centers the box and the first line on each other, whichever is taller.
    const boxDrop = (doc.currentLineHeight() - boxSize) / 2;
    const textTop = box ? y + Math.max(0, -boxDrop) : y;
    let bottom = y + (box ? lineHeight : 0);
    labels.slice(start, start + perRow).forEach((label, index) => {
      const position = isRTL ? perRow - 1 - index : index;
      const offset = position * cellWidth + (isRTL ? 0 : indent);
      if (box) {
        const x = flow.left + offset + (isRTL ? cellWidth - boxSize : 0);
        doc.save().lineWidth(0.7).rect(x, y + Math.max(0, boxDrop), boxSize, boxSize).stroke().restore();
      }
      print(label, {
        size: sizes.option,
        offset: offset + (isRTL ? 0 : boxWidth),
        width: cellWidth - boxWidth,
        y: perRow > 1 || box ? textTop : undefined,
      });
      bottom = Math.max(bottom, doc.y);
    });
    if (perRow > 1 || box) doc.y = bottom;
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

/** Lines to leave under each group: room for more items than an even share. */
export const getSortingLines = (items: number, groups: number): number => Math.ceil(items / Math.max(1, groups)) + 1;

/** Prints an empty table with a column for each group. */
export function renderSortingTable(ctx: PaperContext, items: string[], groups: string[]): void {
  const { doc, flow, isRTL, sizes, print } = ctx;
  const width = flow.width / Math.max(1, groups.length);
  const padding = 4;
  doc.y += 3;
  const top = doc.y;
  let headBottom = top;
  groups.forEach((group, index) => {
    const offset = (isRTL ? groups.length - 1 - index : index) * width + padding;
    print(group, { size: sizes.option, bold: true, align: "center", offset, width: width - 2 * padding, y: top + padding });
    headBottom = Math.max(headBottom, doc.y);
  });
  const bottom = headBottom + getSortingLines(items.length, groups.length) * Math.max(16, sizes.body * 1.6);
  doc.save().lineWidth(0.7).rect(flow.left, top, flow.width, bottom - top);
  doc.moveTo(flow.left, headBottom).lineTo(flow.left + flow.width, headBottom);
  for (let line = 1; line < groups.length; line++) {
    doc.moveTo(flow.left + line * width, top).lineTo(flow.left + line * width, bottom);
  }
  doc.stroke().restore();
  doc.y = bottom + 2;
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
