import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

interface FontRegistrationResult {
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
