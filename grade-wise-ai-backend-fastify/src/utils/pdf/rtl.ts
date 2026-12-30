import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { RTL_LANG_CODES } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const RTL_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function isRtlText(str: string): boolean {
  return RTL_REGEX.test(str);
}

export function toNativeDigits(val: string | number, lang?: string): string {
  const str = String(val);
  const l = (lang || "").toLowerCase();
  if (l === "ur" || l === "fa" || l === "ps" || l === "sd") {
    return str.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)] ?? d);
  }
  if (l === "ar") {
    return str.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
  }
  return str;
}

/**
 * Guards fontkit's GPOSProcessor.applyAnchor against null baseAnchor/markAnchor
 * entries present in OpenType tables of fonts like NotoNastaliqUrdu-Regular.ttf.
 */
export function patchFontkitNullAnchorGuard(doc: PDFKit.PDFDocument): void {
  const internalDoc = doc as unknown as {
    _font?: {
      font?: {
        _layoutEngine?: {
          engine?: {
            GPOSProcessor?: Record<string, unknown>;
          };
        };
      };
    };
  };
  const gposProcessor = internalDoc._font?.font?._layoutEngine?.engine?.GPOSProcessor;
  if (!gposProcessor) return;

  const proto = Object.getPrototypeOf(gposProcessor) as {
    _anchorPatched?: boolean;
    applyAnchor?: (
      markRecord: { markAnchor?: unknown } | null,
      baseAnchor: unknown,
      baseGlyphIndex: number
    ) => unknown;
  };
  if (proto._anchorPatched || typeof proto.applyAnchor !== "function") return;

  const origApplyAnchor = proto.applyAnchor;
  proto.applyAnchor = function (markRecord, baseAnchor, baseGlyphIndex) {
    if (!baseAnchor || !markRecord || !markRecord.markAnchor) return;
    return origApplyAnchor.call(this, markRecord, baseAnchor, baseGlyphIndex);
  };
  proto._anchorPatched = true;
}

export interface FontRegistrationResult {
  fontLoaded: boolean;
  activeFontKey: string;
  fallbackRtlFontLoaded: boolean;
  fallbackLatinFontKey: string;
}

export function registerPaperFonts(
  doc: PDFKit.PDFDocument,
  langKey: string,
  isUrdu: boolean,
  isRTL: boolean
): FontRegistrationResult {
  const fontsDir = path.join(__dirname, "..", "..", "assets", "fonts");
  const notoNastaliqUrduFontPath = path.join(fontsDir, "NotoNastaliqUrdu-Regular.ttf");
  const notoArabicFontPath = path.join(fontsDir, "NotoSansArabic-Regular.ttf");
  const arabicFontPath = path.join(fontsDir, "Amiri-Regular.ttf");
  const quranicFontPath =
    process.env["ARABIC_FONT_PATH"] ?? path.join(fontsDir, "AmiriQuran-Regular.ttf");
  const customUrduFontPath = process.env["URDU_FONT_PATH"];

  let fontLoaded = false;
  let activeFontKey = "";
  let fallbackRtlFontLoaded = false;
  // Latin-capable fallback for characters missing from the Nastaliq/Arabic font
  // (English letters, %, _, ?, etc.) so they never render as tofu boxes.
  let fallbackLatinFontKey = "Helvetica";

  if (isUrdu) {
    if (customUrduFontPath && fs.existsSync(customUrduFontPath)) {
      doc.registerFont("UrduFont", customUrduFontPath);
      activeFontKey = "UrduFont";
      fontLoaded = true;
    } else if (fs.existsSync(notoNastaliqUrduFontPath)) {
      doc.registerFont("UrduFont", notoNastaliqUrduFontPath);
      activeFontKey = "UrduFont";
      fontLoaded = true;
    } else if (fs.existsSync(notoArabicFontPath)) {
      doc.registerFont("UrduFont", notoArabicFontPath);
      activeFontKey = "UrduFont";
      fontLoaded = true;
    } else if (fs.existsSync(arabicFontPath)) {
      doc.registerFont("UrduFont", arabicFontPath);
      activeFontKey = "UrduFont";
      fontLoaded = true;
    }
  } else if (isRTL) {
    if (langKey === "fa" && fs.existsSync(notoArabicFontPath)) {
      doc.registerFont("ArabicFont", notoArabicFontPath);
      activeFontKey = "ArabicFont";
      fontLoaded = true;
    } else if (fs.existsSync(arabicFontPath)) {
      doc.registerFont("ArabicFont", arabicFontPath);
      activeFontKey = "ArabicFont";
      fontLoaded = true;
    } else if (fs.existsSync(notoArabicFontPath)) {
      doc.registerFont("ArabicFont", notoArabicFontPath);
      activeFontKey = "ArabicFont";
      fontLoaded = true;
    } else if (fs.existsSync(quranicFontPath)) {
      doc.registerFont("ArabicFont", quranicFontPath);
      activeFontKey = "ArabicFont";
      fontLoaded = true;
    }
  } else {
    // Register a single Latin+RTL font for mixed-script ("all") papers so
    // Urdu/Arabic/Persian text is never mojibaked by WinAnsi Helvetica.
    if (fs.existsSync(notoArabicFontPath)) {
      doc.registerFont("FallbackRtlFont", notoArabicFontPath);
      fallbackRtlFontLoaded = true;
      if (langKey === "all") {
        activeFontKey = "FallbackRtlFont";
        fontLoaded = true;
      }
    } else if (fs.existsSync(arabicFontPath)) {
      doc.registerFont("FallbackRtlFont", arabicFontPath);
      fallbackRtlFontLoaded = true;
      if (langKey === "all") {
        activeFontKey = "FallbackRtlFont";
        fontLoaded = true;
      }
    }
  }

  if (isRTL && fontLoaded) {
    const latinFallbackPath = fs.existsSync(notoArabicFontPath)
      ? notoArabicFontPath
      : fs.existsSync(arabicFontPath)
        ? arabicFontPath
        : undefined;
    if (latinFallbackPath) {
      fallbackLatinFontKey = "FallbackLatinFont";
      doc.registerFont(fallbackLatinFontKey, latinFallbackPath);
    }
  }

  return { fontLoaded, activeFontKey, fallbackRtlFontLoaded, fallbackLatinFontKey };
}

export interface PdfTextContext {
  langKey: string;
  isUrdu: boolean;
  isRTL: boolean;
  fontLoaded: boolean;
  fallbackRtlFontLoaded: boolean;
  contentLeft: number;
  contentWidth: number;
  applyFont: (isBold?: boolean) => void;
  useEnglish: (isBold?: boolean) => void;
  formatRtlParagraph: (text: string, maxWidth?: number) => string[];
  printRTLText: (
    text: string,
    xOrOptions?: number | PDFKit.Mixins.TextOptions,
    y?: number,
    options?: PDFKit.Mixins.TextOptions
  ) => void;
}

export function createPdfTextContext(
  doc: PDFKit.PDFDocument,
  language: string,
  bodyFontSize: number
): PdfTextContext {
  const langKey = language.toLowerCase();
  const isUrdu = langKey === "ur";
  const isRTL = (RTL_LANG_CODES as readonly string[]).includes(langKey);

  const { fontLoaded, activeFontKey, fallbackRtlFontLoaded, fallbackLatinFontKey } =
    registerPaperFonts(doc, langKey, isUrdu, isRTL);

  const sanitizeTextForActiveFont = (input: string): string => {
    let text = input.replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "");

    if (isRTL && fontLoaded) {
      // Nastaliq/Arabic fonts have curly quotes and RTL punctuation, but not
      // their straight ASCII counterparts; normalize before rendering.
      text = text
        .replace(/[“”«»]/g, (ch) => (ch === "«" ? "‹" : ch === "»" ? "›" : "”"))
        .replace(/[‘’]/g, "’")
        .replace(/\?/g, "؟")
        .replace(/;/g, "؛");

      const internalFont = (
        doc as unknown as {
          _font?: { font?: { hasGlyphForCodePoint?: (cp: number) => boolean } };
        }
      )._font?.font;
      const hasUnderscore = internalFont?.hasGlyphForCodePoint?.(0x005f) ?? true;
      if (!hasUnderscore) {
        text = text.replace(/_{2,}/g, "ــــــــــ");
      }
    } else {
      text = text.replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'");
    }
    return text;
  };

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

  // Pre-reverses native digit/date/time runs and flips brackets in place so fontkit
  // renders them in natural visual order inside RTL tokens.
  const prepareRtlWord = (word: string): string => {
    const flipped = word.replace(/[()[\]]/g, (ch) =>
      ch === "(" ? ")" : ch === ")" ? "(" : ch === "[" ? "]" : "["
    );
    return flipped.replace(
      /[\u0660-\u0669\u06F0-\u06F9]+(?:[:/-][\u0660-\u0669\u06F0-\u06F9]+)*/g,
      (numRun) => numRun.split("").reverse().join("")
    );
  };

  // Tokenizes line into logical chunks:
  // Pure LTR runs (Latin letters, numbers, code symbols, inner spaces) stay together as single atomic tokens
  // RTL words are separated with BiDi bracket & native-digit preparation
  const tokenizeBiDiLine = (line: string): string[] => {
    const tokens: string[] = [];
    let currentLtr = "";
    const words = line.split(/[ \t\r\n]+/);

    for (const word of words) {
      if (!word) continue;

      const isQuestionNumber =
        /^[:.]?[\d\u0660-\u0669\u06F0-\u06F9]+[:.]?$/.test(word) && /[:.]/.test(word);
      const isParenthesizedNumber =
        /^\([\d\u0660-\u0669\u06F0-\u06F9]+\)$|^\[[\d\u0660-\u0669\u06F0-\u06F9]+\]$/.test(word);

      if (isParenthesizedNumber) {
        if (currentLtr.trim()) {
          tokens.push(currentLtr.trim());
          currentLtr = "";
        }
        tokens.push(prepareRtlWord(word));
      } else if (isRtlText(word)) {
        if (currentLtr.trim()) {
          tokens.push(currentLtr.trim());
          currentLtr = "";
        }
        tokens.push(prepareRtlWord(word));
      } else if (isQuestionNumber) {
        if (currentLtr.trim()) {
          tokens.push(currentLtr.trim());
          currentLtr = "";
        }
        if (/^[:.]/.test(word)) {
          tokens.push(" " + word);
        } else {
          tokens.push(word);
        }
      } else {
        if (currentLtr) {
          currentLtr += " " + word;
        } else {
          currentLtr = word;
        }
      }
    }

    if (currentLtr.trim()) {
      tokens.push(currentLtr.trim());
    }

    return tokens;
  };

  // Wraps an RTL text paragraph into lines respecting maxWidth, then reverses tokens per line for PDFKit
  const formatRtlParagraph = (text: string, maxWidth?: number): string[] => {
    if (!isRtlText(text)) return [text];

    const paragraphs = text.split("\n");
    const resultLines: string[] = [];

    for (const para of paragraphs) {
      if (!para.trim()) {
        resultLines.push("");
        continue;
      }

      if (!isRtlText(para)) {
        resultLines.push(para);
        continue;
      }

      const tokens = tokenizeBiDiLine(para);
      let currentTokens: string[] = [];

      for (const token of tokens) {
        const candidateTokens = [...currentTokens, token];
        const candidateStr = candidateTokens.join(" ");
        const width = doc.widthOfString(candidateStr);

        if (maxWidth && maxWidth > 0 && width > maxWidth && currentTokens.length > 0) {
          resultLines.push([...currentTokens].reverse().join(" "));
          currentTokens = [token];
        } else {
          currentTokens.push(token);
        }
      }

      if (currentTokens.length > 0) {
        resultLines.push([...currentTokens].reverse().join(" "));
      }
    }

    return resultLines;
  };

  // For "all" language papers, fontkit handles BiDi shaping per RTL run;
  // wrap on whitespace without reversing words.
  const formatMixedLtrParagraph = (text: string, maxWidth?: number): string[] => {
    const resultLines: string[] = [];
    for (const para of text.split("\n")) {
      if (!para.trim()) {
        resultLines.push("");
        continue;
      }
      if (!maxWidth || maxWidth <= 0 || doc.widthOfString(para) <= maxWidth) {
        resultLines.push(para);
        continue;
      }
      let current = "";
      for (const piece of para.split(/(\s+)/).filter(Boolean)) {
        const candidate = current + piece;
        if (current.trim() && doc.widthOfString(candidate) > maxWidth) {
          resultLines.push(current.trimEnd());
          current = /^\s+$/.test(piece) ? "" : piece;
        } else {
          current = candidate;
        }
      }
      if (current.trim()) resultLines.push(current.trimEnd());
    }
    return resultLines;
  };

  const applyFont = (isBold = false) => {
    if (fontLoaded && activeFontKey) {
      doc.font(activeFontKey);
      patchFontkitNullAnchorGuard(doc);
    } else {
      doc.font(isBold ? "Helvetica-Bold" : "Helvetica");
    }
  };

  // For "all" language papers this resolves to the Latin+RTL combined font;
  // for English-only papers it stays Helvetica.
  const useEnglish = (isBold = false) => {
    applyFont(isBold);
  };

  const contentLeft = doc.page.margins.left;
  const contentWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  // Renders one visual RTL line, using a Latin-capable fallback font for code
  // points absent from the active Urdu/Arabic font (Latin letters, %, _, etc.).
  // This prevents .notdef tofu boxes mid-sentence in mixed-script Urdu papers.
  const renderMixedFontLine = (
    line: string,
    x: number,
    y: number,
    options: PDFKit.Mixins.TextOptions,
    targetWidth: number
  ): void => {
    applyFont(false);
    const primaryKey = activeFontKey || "Helvetica";
    const fallbackKey = fallbackLatinFontKey;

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

  const printRTLText = (
    text: string,
    xOrOptions?: number | PDFKit.Mixins.TextOptions,
    y?: number,
    options?: PDFKit.Mixins.TextOptions
  ) => {
    let x: number | undefined;
    let finalY: number | undefined;
    let printOptions: PDFKit.Mixins.TextOptions = {};

    if (typeof xOrOptions === "number") {
      x = xOrOptions;
      finalY = y;
      printOptions = options || {};
    } else if (typeof xOrOptions === "object") {
      printOptions = xOrOptions;
    }

    const startX = x ?? contentLeft;
    const targetWidth = printOptions.width ?? doc.page.width - doc.page.margins.right - startX;

    const mergedOptions: PDFKit.Mixins.TextOptions = {
      ...printOptions,
      width: targetWidth,
      align: printOptions.align || (isRTL ? "right" : "left"),
      lineGap: printOptions.lineGap ?? (isUrdu ? bodyFontSize * 0.45 : bodyFontSize * 0.22),
    };

    const cleanInput = sanitizeTextForActiveFont(text);

    if ((isRTL && fontLoaded) || (!isRTL && fallbackRtlFontLoaded && isRtlText(cleanInput))) {
      if (!isRTL && fallbackRtlFontLoaded) {
        doc.font("FallbackRtlFont");
      }
      const formattedLines =
        !isRTL && fontLoaded
          ? formatMixedLtrParagraph(cleanInput, targetWidth)
          : formatRtlParagraph(cleanInput, targetWidth);
      if (finalY !== undefined) {
        doc.y = finalY;
      }
      for (const line of formattedLines) {
        if (doc.y + doc.currentLineHeight() > doc.page.height - doc.page.margins.bottom) {
          doc.addPage();
        }
        try {
          if (isRTL && fontLoaded) {
            renderMixedFontLine(line, startX, doc.y, mergedOptions, targetWidth);
          } else {
            doc.text(line, startX, doc.y, mergedOptions);
          }
        } catch (err) {
          console.warn("[PDFKit] RTL text print warning:", err);
          try {
            doc.text(line, startX, doc.y, { ...mergedOptions, features: [] });
          } catch (innerErr) {
            console.error("PDFKit fallback rendering failed:", innerErr);
          }
        }
      }
      if (!isRTL && fallbackRtlFontLoaded) {
        useEnglish(false);
      }
    } else {
      try {
        if (finalY !== undefined) {
          doc.text(text, startX, finalY, mergedOptions);
        } else {
          doc.text(text, startX, doc.y, mergedOptions);
        }
      } catch (err) {
        console.error("PDFKit LTR rendering failed:", err);
      }
    }
  };

  return {
    langKey,
    isUrdu,
    isRTL,
    fontLoaded,
    fallbackRtlFontLoaded,
    contentLeft,
    contentWidth,
    applyFont,
    useEnglish,
    formatRtlParagraph,
    printRTLText,
  };
}
