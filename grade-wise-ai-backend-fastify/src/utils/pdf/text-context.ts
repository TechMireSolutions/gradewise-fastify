/** Fonts, direction and text printing for one paper, shared by every section renderer. */
import { RTL_LANG_CODES } from "./types.js";
import { ensureRoom } from "./layout.js";
import { registerPaperFonts, patchFontkitNullAnchorGuard } from "./fonts.js";
import { createMixedFontLineRenderer } from "./mixed-font-line.js";
import { isRtlText, wrapMixedParagraph, wrapRtlParagraph } from "./rtl-text.js";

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

  const renderMixedFontLine = createMixedFontLineRenderer(doc, {
    applyFont,
    primaryKey: activeFontKey || "Helvetica",
    fallbackKey: fallbackLatinFontKey,
    bodyFontSize,
  });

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
          ? wrapMixedParagraph(doc, cleanInput, targetWidth)
          : wrapRtlParagraph(doc, cleanInput, targetWidth);
      if (finalY !== undefined) {
        doc.y = finalY;
      }
      for (const line of formattedLines) {
        ensureRoom(doc, doc.currentLineHeight());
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
    printRTLText,
  };
}
