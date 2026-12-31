import { BorderStyle, ImageRun, Paragraph, Tab, TabStopType, LeaderType, TextRun, type FileChild } from "docx";
import { getInfoRows } from "../pdf/header.js";
import { getMarksRows } from "../pdf/marks-table.js";
import type { PhysicalPaperOptions } from "../pdf/types.js";
import type { PrintedSection } from "../pdf/versions.js";
import { twips, type WordContext } from "./word-context.js";

const LOGO_POINTS = 54;
export const LINE_BELOW = { bottom: { style: BorderStyle.SINGLE, size: 6, space: 4, color: "auto" } } as const;

/** Width and height of a JPEG, read from its frame header. */
export function getJpegSize(jpeg: Buffer): { width: number; height: number } | null {
  for (let at = 2; at + 9 < jpeg.length && jpeg[at] === 0xff; ) {
    const marker = jpeg[at + 1]!;
    const isFrame = marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);
    if (isFrame) return { height: jpeg.readUInt16BE(at + 5), width: jpeg.readUInt16BE(at + 7) };
    at += 2 + jpeg.readUInt16BE(at + 2);
  }
  return null;
}

function buildLogo(ctx: WordContext, logo: Buffer): Paragraph {
  const { width, height } = getJpegSize(logo) ?? { width: 1, height: 1 };
  // The package counts in pixels, of which there are 96 to an inch.
  const scale = ((LOGO_POINTS * 96) / 72) / Math.max(width, height, 1);
  const transformation = { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
  return ctx.line([new ImageRun({ type: "jpg", data: logo, transformation })]);
}

function buildTitle(ctx: WordContext, options: PhysicalPaperOptions): FileChild[] {
  const { sizes, text, lbl } = ctx;
  const title = [
    ...text(options.instituteName, { size: sizes.header + 4, bold: true, align: "center" }),
    ...(options.examTitle?.trim() ? text(options.examTitle.trim(), { size: sizes.header - 3, bold: true, align: "center" }) : []),
    ...text(`${lbl.subject} ${options.subjectName}`, { size: sizes.header - 2, bold: true, align: "center", after: 6 }),
  ];
  if (!options.logo) return title;
  // An empty cell as wide as the logo keeps the title in the middle of the page.
  const side = LOGO_POINTS + 10;
  return [ctx.table([[[buildLogo(ctx, options.logo)], title, []]], [side, ctx.pageWidth - 2 * side, side])];
}

/** Name and roll number, each with a line to write on. */
function buildStudentInfo(ctx: WordContext): Paragraph {
  const { lbl, pageWidth, runs } = ctx;
  const tab = () => new TextRun({ children: [new Tab()] });
  const tabStops = [
    { type: TabStopType.LEFT, position: twips(pageWidth * 0.57), leader: LeaderType.UNDERSCORE },
    { type: TabStopType.LEFT, position: twips(pageWidth * 0.61) },
    { type: TabStopType.RIGHT, position: twips(pageWidth), leader: LeaderType.UNDERSCORE },
  ];
  return ctx.line([...runs(`${lbl.studentName} `), tab(), tab(), ...runs(`${lbl.rollNo} `), tab()], {
    before: 6,
    after: 4,
    paragraph: { tabStops },
  });
}

function buildMarksTable(ctx: WordContext, sections: PrintedSection[], totalMarks: number): FileChild[] {
  const labelWidth = 90;
  const cellWidth = Math.min(80, (ctx.pageWidth - labelWidth) / (sections.length + 1));
  const rows = getMarksRows(ctx, sections, totalMarks).map((cells, row) =>
    cells.map((cell, column) =>
      cell ? ctx.text(cell, { size: ctx.sizes.option, bold: row === 0 || column === 0, align: "center" }) : []
    )
  );
  return [
    ctx.table(rows, [labelWidth, ...sections.map(() => cellWidth), cellWidth], { bordered: true, rowHeight: 22 }),
    ctx.line([], { after: 4 }),
  ];
}

export function buildWordHeader(ctx: WordContext, sections: PrintedSection[], options: PhysicalPaperOptions): FileChild[] {
  const infoRows = getInfoRows(ctx, options).map((cells) =>
    ctx.table(
      [
        cells.map((cell, index) =>
          ctx.text(cell, { align: index === 0 ? "start" : index === cells.length - 1 ? "end" : "center", after: 3 })
        ),
      ],
      cells.map(() => ctx.pageWidth / cells.length)
    )
  );
  const notes = options.notes?.trim();
  return [
    ...buildTitle(ctx, options),
    // Word joins tables that touch, so a small paragraph stands between them.
    ...infoRows.flatMap((row) => [ctx.line([new TextRun({ text: "", size: 2 })], { paragraph: { spacing: { line: 20, lineRule: "exact" } } }), row]),
    ...((options.includeStudentInfo ?? true) ? [buildStudentInfo(ctx)] : []),
    ...(notes ? ctx.text(`${ctx.lbl.instructions} ${notes}`, { before: 4 }) : []),
    ctx.line([], { after: 8, paragraph: { border: LINE_BELOW } }),
    ...(options.showMarksTable ? buildMarksTable(ctx, sections, options.totalMarks) : []),
  ];
}
