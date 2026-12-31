/** Fonts, direction and text printing for one paper, shared by every section renderer. */
import {
  LABELS,
  RTL_LANG_CODES,
  type LangLabels,
  type PaperTextSize,
  type PhysicalPaperOptions,
} from "./types.js";
import { alignedX, type LineAlign } from "./layout.js";
import { PageFlow } from "./flow.js";
import { registerPaperFonts } from "./fonts.js";
import { createLineRenderer } from "./mixed-font-line.js";
import { findFormulaCode, toCleanText } from "./plain-math.js";
import { isRtlText, reorderMixedLine, startsRtl, toNativeDigits, wrapMixedParagraph, wrapRtlParagraph } from "./rtl-text.js";

export interface FontSizes {
  header: number;
  body: number;
  option: number;
}

export const FONT_SIZES: Record<PaperTextSize, FontSizes> = {
  small: { header: 15, body: 9, option: 8 },
  normal: { header: 18, body: 10, option: 9 },
  large: { header: 21, body: 12, option: 11 },
};

interface PrintOptions {
  size?: number;
  bold?: boolean;
  /** "start" is the side the language is read from. */
  align?: "start" | "center" | "end";
  /** Distance from the left edge of the column. */
  offset?: number;
  width?: number;
  /** Height to print at. Defaults to below the last thing printed. */
  y?: number;
}

/** What it takes to word a label, whatever kind of file it goes into. */
export type Wording = Pick<PaperContext, "lbl" | "digits" | "isRTL">;

export interface PaperContext {
  doc: PDFKit.PDFDocument;
  flow: PageFlow;
  lbl: LangLabels;
  sizes: FontSizes;
  isUrdu: boolean;
  isRTL: boolean;
  /** Numbers and dates in the digits of the paper's language. */
  digits: (value: string | number) => string;
  setFont: (size: number, bold?: boolean) => void;
  /** Width of a text on one line, in the font last set. */
  widthOf: (text: string) => number;
  /** Characters and formula code that could not be printed. */
  problems: Set<string>;
  /** Prints wrapped text and leaves `doc.y` below it. */
  print: (text: string, options?: PrintOptions) => void;
  /** Prints large pale text across the page, below what is printed after it. */
  stamp: (text: string) => void;
  /** Leaves `lines` lines of the current text size empty. */
  space: (lines: number) => void;
}

export function createPaperContext(
  doc: PDFKit.PDFDocument,
  { language = "en", textSize = "normal" }: Pick<PhysicalPaperOptions, "language" | "textSize">
): PaperContext {
  const langKey = language.toLowerCase();
  const isUrdu = langKey === "ur";
  const sizes = FONT_SIZES[textSize];
  const flow = new PageFlow(doc);

  const isRtlLanguage = (RTL_LANG_CODES as readonly string[]).includes(langKey);
  const fonts = registerPaperFonts(doc, langKey, isRtlLanguage);
  // Without a font for the script, the paper falls back to a left-to-right layout.
  const isRTL = isRtlLanguage && fonts.hasScript;
  const problems = new Set<string>();
  const lines = createLineRenderer(doc, problems);
  let activeFonts = fonts.regular;

  const setFont = (size: number, bold = false) => {
    activeFonts = bold ? fonts.bold : fonts.regular;
    doc.font(activeFonts[0]!).fontSize(size);
  };
  const widthOf = (text: string) => lines.layout(text, activeFonts).width;

  const toPrintable = (input: string): string => {
    const text = toCleanText(input).replace(/\u2212/g, "-");
    for (const code of findFormulaCode(text)) problems.add(code);
    if (!isRTL) return text.replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'");

    // Nastaliq/Arabic fonts have curly quotes and RTL punctuation, but not
    // their straight ASCII counterparts; normalize before rendering.
    return text
      .replace(/[“”«»]/g, (ch) => (ch === "«" ? "‹" : ch === "»" ? "›" : "”"))
      .replace(/[‘’]/g, "’")
      .replace(/\?/g, "؟")
      .replace(/;/g, "؛");
  };

  const toSide = (align: PrintOptions["align"], fromRight: boolean): LineAlign => {
    if (align === "center") return "center";
    return (align === "end") !== fromRight ? "right" : "left";
  };

  const print: PaperContext["print"] = (text, options = {}) => {
    const { size = sizes.body, bold = false, align = "start", offset = 0, y } = options;
    const width = options.width ?? flow.width - offset;
    const lineGap = sizes.body * (isUrdu ? 0.45 : 0.22);

    if (y !== undefined) doc.y = y;
    setFont(size, bold);
    const wrapped = toPrintable(text)
      .split("\n")
      .flatMap((paragraph) => {
        // A paper in several languages also has paragraphs that are read from the right.
        const fromRight = isRTL || startsRtl(paragraph);
        const side = toSide(align, fromRight);
        const parts = fromRight
          ? wrapRtlParagraph(widthOf, paragraph, width)
          : wrapMixedParagraph(widthOf, paragraph, width).map((line) => (isRtlText(line) ? reorderMixedLine(line) : line));
        return parts.map((visual) => ({ visual, side }));
      });
    for (const { visual, side } of wrapped) {
      const layout = lines.layout(visual, activeFonts);
      flow.ensure(layout.height);
      const x = flow.left + offset;
      const lineTop = doc.y;
      lines.draw(layout, Math.max(x, alignedX(x, width, layout.width, side)), lineTop, activeFonts);
      doc.y = lineTop + layout.height + lineGap;
    }
  };

  const stamp = (text: string) => {
    // Pages are added in the middle of printing, so the font in use is put back.
    const internal = doc as unknown as { _font: unknown; _fontSize: number };
    const { _font, _fontSize } = internal;
    const fontsInUse = activeFonts;
    const { width, height } = doc.page;
    const [line = ""] = startsRtl(text) ? wrapRtlParagraph(widthOf, toPrintable(text)) : [toPrintable(text)];
    setFont(72, true);
    const size = Math.min(110, (72 * 0.75 * Math.hypot(width, height)) / Math.max(1, widthOf(line)));
    doc.fontSize(size);
    const layout = lines.layout(line, activeFonts);
    const top = height / 2 - layout.height / 2;
    const { y } = doc;
    doc.save().fillOpacity(0.07).rotate(-(Math.atan2(height, width) * 180) / Math.PI, { origin: [width / 2, height / 2] });
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    lines.draw(layout, width / 2 - layout.width / 2, top, activeFonts);
    doc.page.margins.bottom = bottomMargin;
    doc.restore();
    doc.y = y;
    activeFonts = fontsInUse;
    internal._font = _font;
    internal._fontSize = _fontSize;
  };

  return {
    stamp,
    doc,
    flow,
    lbl: LABELS[langKey] ?? LABELS.en!,
    sizes,
    isUrdu,
    isRTL,
    digits: (value) => toNativeDigits(value, langKey),
    problems,
    setFont,
    widthOf: (text) => widthOf(toPrintable(text)),
    print,
    space: (lines) => {
      doc.y += doc.currentLineHeight(true) * lines;
    },
  };
}
