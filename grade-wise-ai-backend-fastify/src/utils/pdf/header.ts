import { drawLine } from "./layout.js";
import { formatPaperDate, formatPaperTime } from "./paper-date.js";
import type { PhysicalPaperOptions } from "./types.js";
import type { PaperContext, Wording } from "./text-context.js";

const LOGO_SIZE = 54;

export const versionLetter = (version: number): string => String.fromCharCode(65 + version);

/** "Version B", or nothing when there is only one version. */
export function versionLabel({ lbl }: Pick<Wording, "lbl">, versionCount = 1, version = 0): string | null {
  return versionCount > 1 ? `${lbl.version} ${versionLetter(version)}` : null;
}

/** The two rows under the title: who, when, how long and for how many marks. */
export function getInfoRows(wording: Wording, options: PhysicalPaperOptions): string[][] {
  const { lbl, digits } = wording;
  const { language, paperTime } = options;
  const className = options.className?.trim();
  const version = versionLabel(wording, options.versionCount, options.version);
  const time = paperTime ? [`${lbl.time} ${digits(formatPaperTime(paperTime, language))}`] : [];
  return [
    [
      `${lbl.teacher} ${options.teacherName}`,
      ...(className ? [`${lbl.className} ${className}`] : []),
      `${lbl.date} ${digits(formatPaperDate(options.paperDate, language))}`,
      ...(className ? [] : time),
    ],
    [
      `${lbl.total} ${digits(options.totalMarks)}`,
      ...(version ? [version] : []),
      ...(className ? time : []),
      `${lbl.duration} ${digits(options.paperDuration)}`,
    ],
  ];
}

/** Prints cells side by side: the first at the reading side, the last at the other. */
function printRow(ctx: PaperContext, cells: string[]): void {
  const { doc, flow, isRTL, sizes, print, setFont, widthOf } = ctx;
  const y = doc.y;
  let bottom = y;

  setFont(sizes.body);
  const widths = cells.map((cell) => Math.ceil(widthOf(cell)) + 1);
  const free = flow.width - widths.reduce((sum, width) => sum + width, 0);
  const gap = free / Math.max(1, cells.length - 1);
  if (gap >= 8) {
    let from = 0;
    cells.forEach((cell, index) => {
      const width = widths[index]!;
      print(cell, { offset: isRTL ? flow.width - from - width : from, width, y });
      from += width + gap;
    });
    doc.y += 3;
    return;
  }

  // Too long for one line: equal cells, in which the text wraps.
  const width = flow.width / cells.length;
  cells.forEach((cell, index) => {
    const position = isRTL ? cells.length - 1 - index : index;
    const align = index === 0 ? "start" : index === cells.length - 1 ? "end" : "center";
    print(cell, { offset: position * width, width, y, align });
    bottom = Math.max(bottom, doc.y);
  });
  doc.y = bottom + 3;
}

/** Labels with a line to write on: the student's name and roll number. */
export function printStudentInfo(ctx: PaperContext): void {
  const { doc, flow, isRTL, lbl, sizes, print, setFont, widthOf } = ctx;
  const fields = [
    { label: lbl.studentName, from: 0, share: 0.57 },
    { label: lbl.rollNo, from: 0.61, share: 0.39 },
  ];
  setFont(sizes.body);
  const y = doc.y + 6;
  let bottom = y;
  for (const { label, from, share } of fields) {
    const width = flow.width * share;
    const offset = flow.width * (isRTL ? 1 - from - share : from);
    print(label, { offset, width, y });
    bottom = Math.max(bottom, doc.y);
    const labelWidth = widthOf(label) + 8;
    const left = flow.left + offset;
    const lineY = y + doc.currentLineHeight() - 2;
    drawLine(doc, isRTL ? left : left + labelWidth, isRTL ? left + width - labelWidth : left + width, lineY, {
      lineWidth: 0.6,
    });
  }
  doc.y = bottom + 4;
}

export function renderHeader(ctx: PaperContext, options: PhysicalPaperOptions): void {
  const { doc, flow, isRTL, lbl, sizes, print, space } = ctx;
  const { instituteName, subjectName, notes, logo } = options;

  // The title stays centered on the page, so the logo's width is kept free on both sides.
  const top = doc.y;
  const inset = logo ? LOGO_SIZE + 10 : 0;
  const title = { align: "center", offset: inset, width: flow.width - 2 * inset, bold: true } as const;
  if (logo) {
    const x = isRTL ? flow.left + flow.width - LOGO_SIZE : flow.left;
    doc.image(logo, x, top, { fit: [LOGO_SIZE, LOGO_SIZE], align: "center", valign: "center" });
  }
  print(instituteName, { ...title, size: sizes.header + 4 });
  if (options.examTitle?.trim()) print(options.examTitle.trim(), { ...title, size: sizes.header - 3 });
  print(`${lbl.subject} ${subjectName}`, { ...title, size: sizes.header - 2 });
  if (logo) doc.y = Math.max(doc.y, top + LOGO_SIZE);
  doc.y += 10;

  for (const row of getInfoRows(ctx, options)) printRow(ctx, row);

  if (options.includeStudentInfo ?? true) printStudentInfo(ctx);
  if (notes?.trim()) {
    doc.y += 4;
    print(`${lbl.instructions} ${notes.trim()}`);
  }

  space(0.4);
  drawLine(doc, flow.left, flow.left + flow.width, doc.y, { lineWidth: 1 });
  doc.y += 12;
}
