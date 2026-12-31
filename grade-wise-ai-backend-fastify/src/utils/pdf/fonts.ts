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

/** Font names to try in order for each character: the paper's own font comes first. */
export interface PaperFonts {
  regular: string[];
  bold: string[];
  /** Whether the paper's own font can write the script of a right-to-left language. */
  hasScript: boolean;
}

const FONTS_DIR = path.join(__dirname, "..", "..", "assets", "fonts");
const NASTALIQ = "NotoNastaliqUrdu-Regular.ttf";
const NOTO_ARABIC = "NotoSansArabic-Regular.ttf";
const AMIRI = "Amiri-Regular.ttf";

/** The first of these files that exists, from the fonts folder unless its path is absolute. */
const findFont = (...files: Array<string | undefined>): string | undefined =>
  files
    .filter((file): file is string => Boolean(file))
    .map((file) => path.resolve(FONTS_DIR, file))
    .find((file) => fs.existsSync(file));

export function registerPaperFonts(doc: PDFKit.PDFDocument, langKey: string, isRTL: boolean): PaperFonts {
  const register = (name: string, file: string | undefined): string[] => {
    if (!file) return [];
    doc.registerFont(name, file);
    return [name];
  };

  const main = () => {
    if (langKey === "ur") return findFont(process.env["URDU_FONT_PATH"], NASTALIQ, NOTO_ARABIC, AMIRI);
    if (langKey === "ar") return findFont(AMIRI, NOTO_ARABIC, process.env["ARABIC_FONT_PATH"], "AmiriQuran-Regular.ttf");
    // Papers in all languages at once use one font that has both scripts.
    return isRTL || langKey === "all" ? findFont(NOTO_ARABIC, AMIRI) : undefined;
  };
  const own = register("PaperFont", main());
  const otherScripts = register("OtherScripts", findFont(NOTO_ARABIC, AMIRI));
  // Symbols of mathematics and science, which none of the others have.
  const symbols = register("Symbols", findFont("DejaVuSans.ttf"));
  const boldSymbols = register("BoldSymbols", findFont("DejaVuSans-Bold.ttf"));

  const latin = own.length > 0 ? [] : ["Helvetica"];
  const boldLatin = own.length > 0 ? [] : ["Helvetica-Bold"];
  return {
    regular: [...own, ...latin, ...otherScripts, ...symbols],
    // The fonts of the other scripts have no bold style.
    bold: [...own, ...boldLatin, ...otherScripts, ...(own.length > 0 ? symbols : boldSymbols)],
    hasScript: own.length > 0,
  };
}
