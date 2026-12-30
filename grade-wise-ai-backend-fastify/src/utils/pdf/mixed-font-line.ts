import { patchFontkitNullAnchorGuard } from "./fonts.js";

interface MixedFontOptions {
  /** Selects the paper's main font on the document. */
  applyFont: (isBold?: boolean) => void;
  primaryKey: string;
  fallbackKey: string;
  bodyFontSize: number;
}

/** Returns a function that draws one line, switching font for characters the main one lacks. */
export function createMixedFontLineRenderer(
  doc: PDFKit.PDFDocument,
  { applyFont, primaryKey, fallbackKey, bodyFontSize }: MixedFontOptions
) {
  // Cached glyph coverage check for any registered font (including PDFKit built-ins).
  const glyphSupportCache = new Map<string, Map<number, boolean>>();
  const fontSupports = (fontKey: string, cp: number): boolean => {
    let cache = glyphSupportCache.get(fontKey);
    if (!cache) {
      cache = new Map<number, boolean>();
      glyphSupportCache.set(fontKey, cache);
    }
    const cached = cache.get(cp);
    if (cached !== undefined) return cached;

    const docInternal = doc as unknown as {
      _font?: { font?: { hasGlyphForCodePoint?: (cp: number) => boolean } };
    };
    const savedFont = docInternal._font;
    doc.font(fontKey);
    const internalFont = docInternal._font?.font;
    docInternal._font = savedFont;

    const supported =
      typeof internalFont?.hasGlyphForCodePoint === "function"
        ? internalFont.hasGlyphForCodePoint(cp)
        : true;
    cache.set(cp, supported);
    return supported;
  };

  // Renders one visual RTL line, using a Latin-capable fallback font for code
  // points absent from the active Urdu/Arabic font (Latin letters, %, _, etc.).
  // This prevents .notdef tofu boxes mid-sentence in mixed-script Urdu papers.
  return (
    line: string,
    x: number,
    y: number,
    options: PDFKit.Mixins.TextOptions,
    targetWidth: number
  ): void => {
    applyFont(false);

    // Drop only characters missing from BOTH fonts (e.g. emoji).
    const usableLine = [...line]
      .filter((ch) => {
        const cp = ch.codePointAt(0) ?? 0;
        return fontSupports(primaryKey, cp) || fontSupports(fallbackKey, cp);
      })
      .join("");

    if (![...usableLine].some((ch) => !fontSupports(primaryKey, ch.codePointAt(0) ?? 0))) {
      doc.text(usableLine, x, y, options);
      return;
    }

    const runs: Array<{ text: string; fallback: boolean }> = [];
    let lastFallback = false;
    for (const ch of usableLine) {
      const cp = ch.codePointAt(0) ?? 0;
      const fallback: boolean = /\s/.test(ch)
        ? lastFallback
        : !fontSupports(primaryKey, cp) && fontSupports(fallbackKey, cp);
      const last = runs[runs.length - 1];
      if (last && last.fallback === fallback) {
        last.text += ch;
      } else {
        runs.push({ text: ch, fallback });
      }
      lastFallback = fallback;
    }

    const measured = runs.map((run) => {
      const fontKey = run.fallback ? fallbackKey : primaryKey;
      doc.font(fontKey);
      patchFontkitNullAnchorGuard(doc);
      return {
        ...run,
        fontKey,
        width: doc.widthOfString(run.text),
        ascender: (doc as unknown as { _font?: { ascender?: number } })._font?.ascender ?? 800,
      };
    });
    applyFont(false);
    const primaryAscender =
      (doc as unknown as { _font?: { ascender?: number } })._font?.ascender ?? 800;
    const fontSize = (doc as unknown as { _fontSize?: number })._fontSize ?? bodyFontSize;
    // PDFKit places the baseline at y + ascender/1000*fontSize. Aligning every
    // font run to one shared baseline keeps fallback English letters on the
    // same visual line as Nastaliq instead of riding above it.
    const sharedBaselineY = y + (primaryAscender / 1000) * fontSize;
    const lineHeight = Math.max(
      doc.currentLineHeight(),
      (() => {
        doc.font(fallbackKey);
        const h = doc.currentLineHeight();
        applyFont(false);
        return h;
      })()
    );

    const totalWidth = measured.reduce((sum, run) => sum + run.width, 0);
    const align = options.align || "right";
    let cursorX = x;
    if (align === "right") cursorX = x + targetWidth - totalWidth;
    else if (align === "center") cursorX = x + (targetWidth - totalWidth) / 2;
    if (cursorX < x) cursorX = x;

    const segmentOptions: PDFKit.Mixins.TextOptions = {
      ...options,
      width: undefined,
      align: "left",
      lineBreak: false,
    };
    for (const run of measured) {
      doc.font(run.fontKey);
      patchFontkitNullAnchorGuard(doc);
      const segmentY = sharedBaselineY - (run.ascender / 1000) * fontSize;
      doc.text(run.text, cursorX, segmentY, segmentOptions);
      cursorX += run.width;
    }
    doc.y = y + lineHeight;
    applyFont(false);
  };
}
