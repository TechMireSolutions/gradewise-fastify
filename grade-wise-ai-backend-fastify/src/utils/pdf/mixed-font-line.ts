import { patchFontkitNullAnchorGuard } from "./fonts.js";
import { NO_BREAK, isRtlText } from "./rtl-text.js";

/** The characters above 0xFF that PDF's built-in fonts, such as Helvetica, can print. */
const BUILT_IN_EXTRAS = new Set([..."€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ"].map((ch) => ch.codePointAt(0)!));
const isInBuiltInFont = (cp: number) =>
  (cp >= 0x20 && cp <= 0x7e) || (cp >= 0xa0 && cp <= 0xff) || BUILT_IN_EXTRAS.has(cp);

interface Run {
  text: string;
  font: string;
}

interface InternalFont {
  ascender?: number;
  font?: { hasGlyphForCodePoint?: (cp: number) => boolean };
}

/** Text of one line, split where the font changes. */
export interface LineLayout {
  runs: Array<Run & { width: number; ascender: number }>;
  width: number;
  height: number;
}

/**
 * Lays out and draws lines in which each character uses the first font of a list
 * that has it: the paper's own font, then those for other scripts and symbols.
 */
export function createLineRenderer(doc: PDFKit.PDFDocument, unprintable: Set<string>) {
  const support = new Map<string, boolean>();
  const widths = new Map<string, number>();
  const internal = doc as unknown as { _font: InternalFont; _fontSize: number };

  const useFont = (font: string) => {
    doc.font(font);
    patchFontkitNullAnchorGuard(doc);
  };

  const supports = (font: string, cp: number): boolean => {
    const key = `${font}|${cp}`;
    let supported = support.get(key);
    if (supported === undefined) {
      useFont(font);
      const { font: file } = internal._font;
      supported = file?.hasGlyphForCodePoint ? file.hasGlyphForCodePoint(cp) : isInBuiltInFont(cp);
      support.set(key, supported);
    }
    return supported;
  };

  const splitRuns = (line: string, fonts: string[]): Run[] => {
    const runs: Run[] = [];
    // A space drawn with a right-to-left word would land on the wrong side of it,
    // so such words are always runs of their own.
    const add = (text: string, font: string, joins: boolean) => {
      const last = runs.at(-1);
      if (joins && last?.font === font) last.text += text;
      else runs.push({ text, font });
    };
    for (const word of line.split(/( +)/).filter(Boolean)) {
      if (word.trim() === "") {
        const last = runs.at(-1);
        add(word, last?.font ?? fonts[0]!, last !== undefined && !isRtlText(last.text));
        continue;
      }
      let isWordStart = true;
      for (const ch of word) {
        const cp = ch.codePointAt(0)!;
        const font = fonts.find((name) => supports(name, cp));
        if (font === undefined) {
          // Marks that only guide the shaping of letters are nothing to miss.
          if (!/[\p{Cf}\p{Cc}\p{Mn}]/u.test(ch)) unprintable.add(ch);
          continue;
        }
        const last = runs.at(-1);
        add(ch, font, !isWordStart || (last !== undefined && !isRtlText(last.text) && !isRtlText(word)));
        isWordStart = false;
      }
    }
    return runs;
  };

  const layout = (line: string, fonts: string[]): LineLayout => {
    useFont(fonts[0]!);
    let height = doc.currentLineHeight(true);
    // Symbols fit in the lines of the main font. Other scripts may need taller ones.
    const mayGrow = isRtlText(line);
    const runs = splitRuns(line.replaceAll(NO_BREAK, " "), fonts).map((run) => {
      useFont(run.font);
      const key = `${run.font}|${internal._fontSize}|${run.text}`;
      let width = widths.get(key);
      if (width === undefined) {
        width = doc.widthOfString(run.text);
        widths.set(key, width);
      }
      if (mayGrow) height = Math.max(height, doc.currentLineHeight(true));
      return { ...run, width, ascender: internal._font.ascender ?? 800 };
    });
    useFont(fonts[0]!);
    return { runs, width: runs.reduce((sum, run) => sum + run.width, 0), height };
  };

  /** Draws a line whose words are already in the order they are seen, from left to right. */
  const draw = ({ runs }: LineLayout, x: number, y: number, fonts: string[]): void => {
    useFont(fonts[0]!);
    // PDFKit places text by its top. All runs share the baseline of the main font.
    const baseline = y + ((internal._font.ascender ?? 800) / 1000) * internal._fontSize;
    let left = x;
    for (const run of runs) {
      useFont(run.font);
      doc.text(run.text, left, baseline - (run.ascender / 1000) * internal._fontSize, { lineBreak: false });
      left += run.width;
    }
    useFont(fonts[0]!);
  };

  return { layout, draw };
}
