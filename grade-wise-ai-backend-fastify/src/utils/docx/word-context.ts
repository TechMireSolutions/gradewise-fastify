/** Text and table building for a Word paper, the counterpart of `../pdf/text-context.ts`. */
import {
  AlignmentType,
  BorderStyle,
  Paragraph,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlignTable,
  WidthType,
  type IParagraphOptions,
  type ParagraphChild,
} from "docx";
import { getColumnCount, COLUMN_GAP, getMargins } from "../pdf/layout.js";
import { findFormulaCode, toCleanText } from "../pdf/plain-math.js";
import { NO_BREAK, startsRtl, toNativeDigits } from "../pdf/rtl-text.js";
import { FONT_SIZES, type FontSizes, type Wording } from "../pdf/text-context.js";
import { LABELS, RTL_LANG_CODES, type PhysicalPaperOptions } from "../pdf/types.js";

/** Points to twips, the unit of Word. */
export const twips = (points: number): number => Math.round(points * 20);

const PAGE_POINTS = { A4: [595.28, 841.89], A5: [419.53, 595.28], LETTER: [612, 792] } as const;

/** Fonts that come with Word. Where one is missing, Word puts another in its place. */
const SCRIPT_FONTS: Record<string, string> = { ur: "Urdu Typesetting", ar: "Traditional Arabic", fa: "Arial" };

/** Latin words, numbers and formulas inside a text that is read from the right. */
const LEFT_TO_RIGHT_PART = /[A-Za-z0-9\u0370-\u03FF√∛∑∫](?:[^\u0590-\u08FF\uFB50-\uFEFC\n]*[A-Za-z0-9\u0370-\u03FF⁰-₎²³¹°%])?/g;

interface TextOptions {
  size?: number;
  bold?: boolean;
  align?: "start" | "center" | "end";
  /** Points kept free before and after. */
  before?: number;
  after?: number;
  /** Any other paragraph option of the `docx` package. */
  paragraph?: Omit<IParagraphOptions, "children" | "text">;
}

export interface WordContext extends Wording {
  sizes: FontSizes;
  columns: number;
  /** Points between the page margins, and in one column. */
  pageWidth: number;
  columnWidth: number;
  page: { size: { width: number; height: number }; margin: { top: number; bottom: number; left: number; right: number; footer: number } };
  /** Formula code that is left as it was typed. */
  problems: Set<string>;
  /** Text as it goes on paper. Notes the formula code that is left in it. */
  clean: (text: string) => string;
  /** Pieces of text, for a paragraph with more in it than text. `rtl` is its direction. */
  runs: (text: string, options?: Pick<TextOptions, "size" | "bold">, rtl?: boolean) => TextRun[];
  /** One paragraph for each line of the text. */
  text: (text: string, options?: TextOptions) => Paragraph[];
  /** One paragraph with tabs or fields among its text. */
  line: (children: ParagraphChild[], options?: TextOptions) => Paragraph;
  /** A table as wide as its columns, in points. Cells hold paragraphs. */
  table: (rows: Paragraph[][][], widths: number[], options?: { bordered?: boolean; rowHeight?: number }) => Table;
}

/** The reading side is where Word starts without being told. */
const ALIGNMENT = { start: undefined, center: AlignmentType.CENTER, end: AlignmentType.END } as const;
const NO_LINE = { style: BorderStyle.NONE, size: 0, color: "auto" };
const NO_BORDERS = { top: NO_LINE, bottom: NO_LINE, left: NO_LINE, right: NO_LINE, insideHorizontal: NO_LINE, insideVertical: NO_LINE };

export function createWordContext(options: PhysicalPaperOptions, columns = getColumnCount(options)): WordContext {
  const language = (options.language ?? "en").toLowerCase();
  const isRTL = (RTL_LANG_CODES as readonly string[]).includes(language);
  const sizes = FONT_SIZES[options.textSize ?? "normal"];
  const [width, height] = PAGE_POINTS[options.pageSize];
  const margins = getMargins(options.pageSize, columns);
  const pageWidth = width - margins.left - margins.right;
  const font = { ascii: "Arial", hAnsi: "Arial", cs: SCRIPT_FONTS[language] ?? "Arial" };
  const problems = new Set<string>();

  const runs: WordContext["runs"] = (input, { size = sizes.body, bold = false } = {}, rtl = isRTL) => {
    const text = input.replaceAll(NO_BREAK, "\u00A0");
    const make = (part: string, rightToLeft: boolean) => new TextRun({ text: part, bold, size: size * 2, font, rightToLeft });
    if (!rtl) return [make(text, false)];
    const made: TextRun[] = [];
    let end = 0;
    for (const match of text.matchAll(LEFT_TO_RIGHT_PART)) {
      if (match.index > end) made.push(make(text.slice(end, match.index), true));
      end = match.index + match[0].length;
      made.push(make(match[0], false));
    }
    if (end < text.length || made.length === 0) made.push(make(text.slice(end), true));
    return made;
  };

  const toParagraph = (children: ParagraphChild[], rtl: boolean, { align = "start", before = 0, after = 0, paragraph }: TextOptions) =>
    new Paragraph({
      bidirectional: rtl,
      alignment: ALIGNMENT[align],
      ...paragraph,
      spacing: { before: twips(before), after: twips(after), ...paragraph?.spacing },
      children,
    });

  const clean: WordContext["clean"] = (input) => {
    const cleaned = toCleanText(input);
    for (const code of findFormulaCode(cleaned)) problems.add(code);
    return cleaned;
  };

  const text: WordContext["text"] = (input, options = {}) => {
    const lines = clean(input).split("\n");
    return lines.map((line, index) => {
      const rtl = isRTL || startsRtl(line);
      return toParagraph(runs(line, options, rtl), rtl, {
        ...options,
        before: index === 0 ? options.before : 0,
        after: index === lines.length - 1 ? options.after : 0,
      });
    });
  };

  const table: WordContext["table"] = (rows, widths, { bordered = false, rowHeight } = {}) =>
    new Table({
      visuallyRightToLeft: isRTL,
      layout: TableLayoutType.FIXED,
      width: { size: twips(widths.reduce((sum, one) => sum + one, 0)), type: WidthType.DXA },
      columnWidths: widths.map(twips),
      ...(!bordered && { borders: NO_BORDERS }),
      rows: rows.map(
        (cells) =>
          new TableRow({
            cantSplit: true,
            ...(rowHeight && { height: { value: twips(rowHeight), rule: "atLeast" as const } }),
            children: cells.map(
              (children, index) =>
                new TableCell({
                  width: { size: twips(widths[index] ?? 0), type: WidthType.DXA },
                  verticalAlign: bordered ? VerticalAlignTable.CENTER : VerticalAlignTable.TOP,
                  margins: { left: bordered ? 80 : 0, right: 80, top: 0, bottom: 0 },
                  children: children.length > 0 ? children : [new Paragraph({})],
                })
            ),
          })
      ),
    });

  return {
    lbl: LABELS[language] ?? LABELS["en"]!,
    digits: (value) => (isRTL ? toNativeDigits(value, language) : String(value)),
    isRTL,
    sizes,
    columns,
    pageWidth,
    columnWidth: (pageWidth - COLUMN_GAP * (columns - 1)) / columns,
    page: {
      size: { width: twips(width), height: twips(height) },
      margin: { top: twips(margins.top), bottom: twips(margins.bottom), left: twips(margins.left), right: twips(margins.right), footer: twips(24) },
    },
    problems,
    clean,
    runs,
    text,
    line: (children, options = {}) => toParagraph(children, isRTL, options),
    table,
  };
}
