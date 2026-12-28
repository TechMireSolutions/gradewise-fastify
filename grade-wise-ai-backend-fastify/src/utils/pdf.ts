import PDFDocument from "pdfkit";
import type { Writable } from "stream";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { alignMatchingColumns } from "../modules/assessments/matching-pairs.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface PhysicalPaperOptions {
  instituteName: string;
  teacherName: string;
  subjectName: string;
  paperDate: string;
  paperTime: string;
  paperDuration: string;
  totalMarks: number;
  notes?: string;
  pageSize: "A4" | "A5" | "LETTER";
  headerFontSize: number;
  bodyFontSize: number;
  optionFontSize?: number;
  questions: PaperQuestion[];
  language?: string;
  includeAnswerKey?: boolean;
  includeStudentInfo?: boolean;
  groupBySection?: boolean;
  showMarksPerQuestion?: boolean;
  shortAnswerLines?: number;
  showPageNumbers?: boolean;
}

export interface PaperQuestion {
  questionNumber: number;
  questionText: string;
  questionType: string;
  options?: string[];
  leftItems?: string[];
  rightItems?: string[];
  correctAnswer?: string;
  marks: number;
}

/**
 * Guards fontkit's GPOSProcessor.applyAnchor against null baseAnchor/markAnchor
 * entries present in OpenType tables of fonts like NotoNastaliqUrdu-Regular.ttf.
 */
function patchFontkitNullAnchorGuard(doc: PDFKit.PDFDocument): void {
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
    applyAnchor?: (markRecord: { markAnchor?: unknown } | null, baseAnchor: unknown, baseGlyphIndex: number) => unknown;
  };
  if (proto._anchorPatched || typeof proto.applyAnchor !== "function") return;

  const origApplyAnchor = proto.applyAnchor;
  proto.applyAnchor = function (markRecord, baseAnchor, baseGlyphIndex) {
    if (!baseAnchor || !markRecord || !markRecord.markAnchor) return;
    return origApplyAnchor.call(this, markRecord, baseAnchor, baseGlyphIndex);
  };
  proto._anchorPatched = true;
}

export function generatePhysicalPaperPdf(
  options: PhysicalPaperOptions,
  outputStream: Writable
): void {
  const {
    instituteName,
    teacherName,
    subjectName,
    paperDate,
    paperTime,
    paperDuration,
    totalMarks,
    notes,
    pageSize,
    headerFontSize,
    bodyFontSize,
    optionFontSize,
    questions,
    language = "en",
    includeAnswerKey = true,
    includeStudentInfo = true,
    groupBySection = true,
    showMarksPerQuestion = true,
    shortAnswerLines = 2,
    showPageNumbers = true,
  } = options;

  const doc = new PDFDocument({
    size: pageSize,
    margins: { top: 50, bottom: 55, left: 60, right: 60 },
    bufferPages: showPageNumbers,
  });

  doc.on("error", (err) => {
    outputStream.destroy(err);
  });

  doc.pipe(outputStream);

  const langKey = language.toLowerCase();
  const isUrdu = langKey === "ur";
  const isRTL = ["ur", "ar", "fa", "sd", "ps"].includes(langKey);

  interface LangLabels {
    subject: string;
    teacher: string;
    total: string;
    duration: string;
    instructions: string;
    question: string;
    marks: string;
    date: string;
    time: string;
    options: string[];
    sectionPrefix: string;
    sectionLetters: string[];
    sectionTitles: Record<string, string>;
    columnA: string;
    columnB: string;
    trueFalseOptions: [string, string];
    studentName: string;
    rollNo: string;
    answerKeyTitle: string;
    pageLabel: string;
    ofLabel: string;
  }

  const LABELS: Record<string, LangLabels> = {
    ar: {
      subject: "المادة:",
      teacher: "المعلم:",
      total: "المجموع الكلي:",
      duration: "المدة:",
      instructions: "التعليمات:",
      question: "السؤال",
      marks: "علامة",
      date: "التاريخ:",
      time: "الوقت:",
      options: ["أ", "ب", "ج", "د", "هـ", "و"],
      sectionPrefix: "القسم",
      sectionLetters: ["أ", "ب", "ج", "د", "هـ", "و"],
      sectionTitles: {
        multiple_choice: "أسئلة الاختيار من متعدد",
        true_false: "صح أم خطأ",
        fill_in_the_blank: "املأ الفراغات",
        short_answer: "أسئلة الإجابات القصيرة",
        matching: "أسئلة المطابقة",
      },
      columnA: "العمود أ",
      columnB: "العمود ب",
      trueFalseOptions: ["صواب", "خطأ"],
      studentName: "اسم الطالب:",
      rollNo: "رقم الجلوس:",
      answerKeyTitle: "مفتاح الإجابات",
      pageLabel: "صفحة",
      ofLabel: "من",
    },
    fa: {
      subject: "موضوع:",
      teacher: "معلم:",
      total: "مجموع نمرات:",
      duration: "مدت:",
      instructions: "دستورالعمل:",
      question: "سوال",
      marks: "نمره",
      date: "تاریخ:",
      time: "زمان:",
      options: ["ا", "ب", "ج", "د", "هـ", "و"],
      sectionPrefix: "بخش",
      sectionLetters: ["الف", "ب", "ج", "د", "هـ", "و"],
      sectionTitles: {
        multiple_choice: "سوالات چهارگزینه‌ای",
        true_false: "صحیح یا غلط",
        fill_in_the_blank: "جای خالی را پر کنید",
        short_answer: "سوالات پاسخ کوتاه",
        matching: "سوالات تطبیقی",
      },
      columnA: "ستون الف",
      columnB: "ستون ب",
      trueFalseOptions: ["صحیح", "غلط"],
      studentName: "نام دانش‌آموز:",
      rollNo: "شماره دانشجویی:",
      answerKeyTitle: "کلید پاسخ",
      pageLabel: "صفحه",
      ofLabel: "از",
    },
    ur: {
      subject: "مضمون:",
      teacher: "استاد:",
      total: "کل نمبر:",
      duration: "دورانیہ:",
      instructions: "ہدایات:",
      question: "سوال",
      marks: "نمبر",
      date: "تاریخ:",
      time: "وقت:",
      options: ["ا", "ب", "ج", "د", "ہ", "و"],
      sectionPrefix: "حصہ",
      sectionLetters: ["الف", "ب", "ج", "د", "ہ", "و"],
      sectionTitles: {
        multiple_choice: "کثیر الانتخابی سوالات",
        true_false: "درست یا غلط",
        fill_in_the_blank: "خالی جگہ پُر کریں",
        short_answer: "مختصر جوابات کے سوالات",
        matching: "کالم ملائیں",
      },
      columnA: "کالم الف",
      columnB: "کالم ب",
      trueFalseOptions: ["درست", "غلط"],
      studentName: "طالب علم کا نام:",
      rollNo: "رول نمبر:",
      answerKeyTitle: "جوابات کی کنجی",
      pageLabel: "صفحہ",
      ofLabel: "از",
    },
    en: {
      subject: "Subject:",
      teacher: "Teacher:",
      total: "Total Marks:",
      duration: "Duration:",
      instructions: "Instructions:",
      question: "Question",
      marks: "marks",
      date: "Date:",
      time: "Time:",
      options: ["A", "B", "C", "D", "E", "F"],
      sectionPrefix: "Section",
      sectionLetters: ["A", "B", "C", "D", "E", "F"],
      sectionTitles: {
        multiple_choice: "Multiple Choice Questions",
        true_false: "True / False",
        fill_in_the_blank: "Fill in the Blanks",
        short_answer: "Short Answer Questions",
        matching: "Matching Questions",
      },
      columnA: "Column A",
      columnB: "Column B",
      trueFalseOptions: ["True", "False"],
      studentName: "Student Name:",
      rollNo: "Roll No:",
      answerKeyTitle: "Answer Key",
      pageLabel: "Page",
      ofLabel: "of",
    },
  };
  const lbl: LangLabels = LABELS[langKey] ?? LABELS.en!;

  const notoNastaliqUrduFontPath = path.join(__dirname, "..", "assets", "fonts", "NotoNastaliqUrdu-Regular.ttf");
  const notoArabicFontPath = path.join(__dirname, "..", "assets", "fonts", "NotoSansArabic-Regular.ttf");
  const arabicFontPath = path.join(__dirname, "..", "assets", "fonts", "Amiri-Regular.ttf");
  const quranicFontPath = process.env["ARABIC_FONT_PATH"] ?? path.join(__dirname, "..", "assets", "fonts", "AmiriQuran-Regular.ttf");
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

  const RTL_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

  const isRtlText = (str: string): boolean => RTL_REGEX.test(str);

  const toNativeDigits = (val: string | number, lang?: string): string => {
    const str = String(val);
    const l = (lang || "").toLowerCase();
    if (l === "ur" || l === "fa" || l === "ps" || l === "sd") {
      return str.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)] ?? d);
    }
    if (l === "ar") {
      return str.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)] ?? d);
    }
    return str;
  };

  const sanitizeTextForActiveFont = (input: string): string => {
    let text = input
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "");

    if (isRTL && fontLoaded) {
      // Nastaliq/Arabic fonts have curly quotes and RTL punctuation, but not
      // their straight ASCII counterparts; normalize before rendering.
      text = text
        .replace(/[“”«»]/g, (ch) => (ch === "«" ? "‹" : ch === "»" ? "›" : "”"))
        .replace(/[‘’]/g, "’")
        .replace(/\?/g, "؟")
        .replace(/;/g, "؛");

      const internalFont = (doc as unknown as { _font?: { font?: { hasGlyphForCodePoint?: (cp: number) => boolean } } })._font?.font;
      const hasUnderscore = internalFont?.hasGlyphForCodePoint?.(0x005f) ?? true;
      if (!hasUnderscore) {
        text = text.replace(/_{2,}/g, "ــــــــــ");
      }
    } else {
      text = text
        .replace(/[“”«»]/g, '"')
        .replace(/[‘’]/g, "'");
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

    const supported = typeof internalFont?.hasGlyphForCodePoint === "function"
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
    return flipped.replace(/[\u0660-\u0669\u06F0-\u06F9]+(?:[:/-][\u0660-\u0669\u06F0-\u06F9]+)*/g, (numRun) =>
      numRun.split("").reverse().join("")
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

      const isQuestionNumber = /^[:.]?[\d\u0660-\u0669\u06F0-\u06F9]+[:.]?$/.test(word) && /[:.]/.test(word);
      const isParenthesizedNumber = /^\([\d\u0660-\u0669\u06F0-\u06F9]+\)$|^\[[\d\u0660-\u0669\u06F0-\u06F9]+\]$/.test(word);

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
  const useEnglish = (isBold = false) => { applyFont(isBold); };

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
    const primaryAscender = (doc as unknown as { _font?: { ascender?: number } })._font?.ascender ?? 800;
    const fontSize = (doc as unknown as { _fontSize?: number })._fontSize ?? bodyFontSize;
    // PDFKit places the baseline at y + ascender/1000*fontSize. Aligning every
    // font run to one shared baseline keeps fallback English letters on the
    // same visual line as Nastaliq instead of riding above it.
    const sharedBaselineY = y + (primaryAscender / 1000) * fontSize;
    const lineHeight = Math.max(doc.currentLineHeight(), (() => {
      doc.font(fallbackKey);
      const h = doc.currentLineHeight();
      applyFont(false);
      return h;
    })());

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

  const printRTLText = (text: string, xOrOptions?: number | PDFKit.Mixins.TextOptions, y?: number, options?: PDFKit.Mixins.TextOptions) => {
    let x: number | undefined;
    let finalY: number | undefined;
    let printOptions: PDFKit.Mixins.TextOptions = {};

    if (typeof xOrOptions === 'number') {
      x = xOrOptions;
      finalY = y;
      printOptions = options || {};
    } else if (typeof xOrOptions === 'object') {
      printOptions = xOrOptions;
    }

    const startX = x ?? contentLeft;
    const targetWidth = printOptions.width ?? (doc.page.width - doc.page.margins.right - startX);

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
      const formattedLines = !isRTL && fontLoaded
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

  const optionFontSizeFinal = Math.max(7, optionFontSize ?? bodyFontSize - 1);

  // 1. Header (Centered Layout)
  applyFont(true);
  doc.fontSize(headerFontSize + 6);
  printRTLText(instituteName, { align: "center" });

  doc.moveDown(0.35);
  doc.fontSize(headerFontSize + 1);
  printRTLText(`${lbl.subject} ${subjectName}`, { align: "center" });

  doc.moveDown(0.8);

  // 2. Grid Metadata Table
  const startY = doc.y;

  doc.fontSize(bodyFontSize);
  if (isRTL && fontLoaded) {
    const metadataCol = contentWidth / 3;
    applyFont(false);
    // Right col: Teacher
    printRTLText(`${lbl.teacher} ${teacherName}`, contentLeft + 2 * metadataCol, startY, { width: metadataCol, align: "right" });
    const row1Col1Y = doc.y;
    // Center col: Date
    printRTLText(`${lbl.date} ${toNativeDigits(paperDate, langKey)}`, contentLeft + metadataCol, startY, { width: metadataCol, align: "center" });
    const row1Col2Y = doc.y;
    // Left col: Time
    printRTLText(`${lbl.time} ${toNativeDigits(paperTime, langKey)}`, contentLeft, startY, { width: metadataCol, align: "left" });

    const nextY = Math.max(row1Col1Y, row1Col2Y, doc.y, startY + doc.currentLineHeight() + 6);
    applyFont(false);
    // Right col: Total Marks
    const displayTotalMarks = toNativeDigits(totalMarks, langKey);
    printRTLText(`${lbl.total} ${displayTotalMarks}`, contentLeft + contentWidth / 2, nextY, { width: contentWidth / 2, align: "right" });
    const row2Col1Y = doc.y;
    // Left col: Duration
    printRTLText(`${lbl.duration} ${toNativeDigits(paperDuration, langKey)}`, contentLeft, nextY, { width: contentWidth / 2, align: "left" });
    doc.y = Math.max(row2Col1Y, doc.y, nextY + doc.currentLineHeight()) + 6;
  } else {
    useEnglish();
    const metadataCol = contentWidth / 3;
    doc.text(`${lbl.teacher} ${teacherName}`, contentLeft, startY, { width: metadataCol, align: "left" });
    const row1Col1Y = doc.y;
    doc.text(`${lbl.date} ${paperDate}`, contentLeft + metadataCol, startY, { width: metadataCol, align: "center" });
    const row1Col2Y = doc.y;
    doc.text(`${lbl.time} ${paperTime}`, contentLeft + 2 * metadataCol, startY, { width: metadataCol, align: "right" });

    const nextY = Math.max(row1Col1Y, row1Col2Y, doc.y, startY + doc.currentLineHeight() + 6);
    doc.text(`${lbl.total} ${totalMarks}`, contentLeft, nextY, { width: contentWidth / 2, align: "left" });
    const row2Col1Y = doc.y;
    doc.text(`${lbl.duration} ${paperDuration}`, contentLeft + contentWidth / 2, nextY, { width: contentWidth / 2, align: "right" });
    doc.y = Math.max(row2Col1Y, doc.y, nextY + doc.currentLineHeight()) + 6;
  }

  if (includeStudentInfo) {
    doc.moveDown(0.5);
    const studentY = doc.y;
    doc.fontSize(bodyFontSize - 0.5);
    if (isRTL && fontLoaded) {
      applyFont(false);
      const nameLabel = lbl.studentName;
      const rollLabel = lbl.rollNo;
      const nameLabelWidth = doc.widthOfString(nameLabel) + 8;
      const rollLabelWidth = doc.widthOfString(rollLabel) + 8;
      const rightColX = contentLeft + contentWidth * 0.45;
      const rightColWidth = contentWidth * 0.55;
      const leftColWidth = contentWidth * 0.4;

      printRTLText(nameLabel, rightColX, studentY, { width: rightColWidth, align: "right" });
      const lineY = studentY + doc.currentLineHeight() - 3;
      doc
        .save()
        .lineWidth(0.6)
        .moveTo(rightColX, lineY)
        .lineTo(rightColX + rightColWidth - nameLabelWidth, lineY)
        .stroke()
        .restore();

      printRTLText(rollLabel, contentLeft, studentY, { width: leftColWidth, align: "right" });
      doc
        .save()
        .lineWidth(0.6)
        .moveTo(contentLeft, lineY)
        .lineTo(contentLeft + leftColWidth - rollLabelWidth, lineY)
        .stroke()
        .restore();

      doc.y = Math.max(doc.y, studentY + doc.currentLineHeight()) + 6;
    } else {
      useEnglish(false);
      const nameLabelWidth = doc.widthOfString(lbl.studentName) + 8;
      const rollLabelWidth = doc.widthOfString(lbl.rollNo) + 8;
      const leftColWidth = contentWidth * 0.56;
      const rightColX = contentLeft + contentWidth * 0.6;
      const rightColWidth = contentWidth * 0.4;
      const lineY = studentY + doc.currentLineHeight() - 3;

      doc.text(lbl.studentName, contentLeft, studentY, { width: leftColWidth, align: "left" });
      doc
        .save()
        .lineWidth(0.6)
        .moveTo(contentLeft + nameLabelWidth, lineY)
        .lineTo(contentLeft + leftColWidth, lineY)
        .stroke()
        .restore();

      doc.text(lbl.rollNo, rightColX, studentY, { width: rightColWidth, align: "left" });
      doc
        .save()
        .lineWidth(0.6)
        .moveTo(rightColX + rollLabelWidth, lineY)
        .lineTo(rightColX + rightColWidth, lineY)
        .stroke()
        .restore();

      doc.y = Math.max(doc.y, studentY + doc.currentLineHeight()) + 6;
    }
  }

  if (notes) {
    doc.moveDown(0.5);
    doc.fontSize(bodyFontSize - 1);
    if (isRTL && fontLoaded) {
      applyFont(false);
      printRTLText(`${lbl.instructions} ${notes}`, { align: "right" });
    } else {
      if (fontLoaded) applyFont(false);
      else doc.font("Helvetica-Oblique");
      printRTLText(`${lbl.instructions} ${notes}`, { align: "left" });
    }
  }

  // 3. Separator
  doc.moveDown(1.1);
  doc.moveTo(contentLeft, doc.y).lineTo(contentLeft + contentWidth, doc.y).stroke();
  doc.moveDown(1.4);

  // 4. Group Questions by Type into Separate Sections
  const SECTION_TYPE_ORDER = [
    "multiple_choice",
    "true_false",
    "fill_in_the_blank",
    "short_answer",
    "matching",
  ] as const;

  interface SectionGroup {
    typeKey: string;
    questions: PaperQuestion[];
    showHeader: boolean;
  }

  const sections: SectionGroup[] = [];
  if (groupBySection) {
    const groupedByType = new Map<string, PaperQuestion[]>();
    for (const q of questions) {
      const typeKey = (q.questionType || "multiple_choice").toLowerCase();
      const list = groupedByType.get(typeKey) ?? [];
      list.push(q);
      groupedByType.set(typeKey, list);
    }

    const orderedTypes: string[] = [
      ...SECTION_TYPE_ORDER.filter((t) => groupedByType.has(t)),
      ...Array.from(groupedByType.keys()).filter(
        (t) => !(SECTION_TYPE_ORDER as readonly string[]).includes(t)
      ),
    ];

    for (const typeKey of orderedTypes) {
      const list = groupedByType.get(typeKey) ?? [];
      if (list.length > 0) {
        sections.push({ typeKey, questions: list, showHeader: true });
      }
    }
  } else if (questions.length > 0) {
    sections.push({ typeKey: "all", questions, showHeader: false });
  }

  const resolveMatchingColumns = (q: PaperQuestion): { leftItems: string[]; rightItems: string[] } => {
    let leftItems = q.leftItems ?? [];
    let rightItems = q.rightItems ?? [];
    let correctAnswer: string | undefined = q.correctAnswer;
    if (q.options && q.options.length === 1) {
      try {
        const parsed = JSON.parse(q.options[0] ?? "") as {
          leftItems?: unknown[];
          rightItems?: unknown[];
          left_items?: unknown[];
          right_items?: unknown[];
          correctAnswer?: string;
          correct_answer?: string;
        };
        const parsedLeft = parsed.leftItems ?? parsed.left_items;
        const parsedRight = parsed.rightItems ?? parsed.right_items;
        if (Array.isArray(parsedLeft) || Array.isArray(parsedRight)) {
          if (leftItems.length === 0 && Array.isArray(parsedLeft)) leftItems = parsedLeft.map(String);
          if (rightItems.length === 0 && Array.isArray(parsedRight)) rightItems = parsedRight.map(String);
        }
        correctAnswer = correctAnswer ?? parsed.correctAnswer ?? parsed.correct_answer;
      } catch {
        // Ignore non-JSON option strings
      }
    }
    const aligned = alignMatchingColumns(leftItems, rightItems, correctAnswer);
    return { leftItems: aligned.leftItems, rightItems: aligned.rightItems };
  };

  const formatUnknownTypeTitle = (typeKey: string): string =>
    typeKey
      .split("_")
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");

  let sequentialNumber = 1;
  const answerKeyEntries: Array<{ num: number; answer: string }> = [];

  for (let sIdx = 0; sIdx < sections.length; sIdx++) {
    const section = sections[sIdx]!;
    const sectionQuestions = section.questions;
    if (sectionQuestions.length === 0) continue;

    if (section.showHeader) {
      // Ensure section header is not orphaned at the bottom of a page
      if (doc.y + 100 > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
      }

      const sectionLetter = lbl.sectionLetters[sIdx] ?? String(sIdx + 1);
      const sectionTitle = lbl.sectionTitles[section.typeKey] ?? formatUnknownTypeTitle(section.typeKey);
      const sectionMarks = sectionQuestions.reduce((sum, item) => sum + Number(item.marks || 0), 0);

      // Section Header
      applyFont(true);
      doc.fontSize(bodyFontSize + 2);
      if (isRTL && fontLoaded) {
        const marksText = `(${toNativeDigits(sectionMarks, langKey)} ${lbl.marks})`;
        printRTLText(`${lbl.sectionPrefix} ${sectionLetter}: ${sectionTitle} ${marksText}`, { align: "right" });
      } else {
        useEnglish(true);
        doc.text(
          `Section ${sectionLetter}: ${sectionTitle}  (${sectionMarks} marks)`,
          contentLeft,
          doc.y,
          { align: "left", width: contentWidth }
        );
      }

      doc.moveDown(0.25);
      doc
        .save()
        .lineWidth(0.75)
        .moveTo(contentLeft, doc.y)
        .lineTo(contentLeft + contentWidth, doc.y)
        .stroke()
        .restore();
      doc.moveDown(0.7);
    }

    // Render questions within this section
    for (const q of sectionQuestions) {
      const qNum = sequentialNumber++;
      const typeKey = (q.questionType || "multiple_choice").toLowerCase();
      if (q.correctAnswer && q.correctAnswer.trim()) {
        answerKeyEntries.push({ num: qNum, answer: q.correctAnswer.trim() });
      }
      const matchingCols = typeKey === "matching" ? resolveMatchingColumns(q) : null;
      const optionList =
        typeKey === "true_false" && (!q.options || q.options.length === 0)
          ? lbl.trueFalseOptions
          : typeKey === "matching"
            ? undefined
            : q.options;

      const clampedShortLines = Math.max(0, Math.min(8, Math.round(shortAnswerLines)));
      const extraRows = matchingCols
        ? Math.max(matchingCols.leftItems.length, matchingCols.rightItems.length) + 1
        : typeKey === "short_answer"
          ? clampedShortLines
          : optionList?.length || 0;

      const rowHeight = optionFontSizeFinal + (isUrdu ? 14 : 8);
      const estQuestionHeight = 32 + extraRows * rowHeight + 24;

      if (doc.y + estQuestionHeight > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
      }

      applyFont(true);
      doc.fontSize(bodyFontSize);

      const cleanQuestionText = (q.questionText || "")
        .replace(/^(?:Q\d+[:.]?|Question\s*\d+[:.]?|سوال\s*[\d\u0660-\u0669\u06F0-\u06F9]+[:.]?|السؤال\s*[\d\u0660-\u0669\u06F0-\u06F9]+[:.]?|[\d\u0660-\u0669\u06F0-\u06F9]+[:.-])\s*/i, "")
        .replace(/\s*\(\s*\d+\s*(?:marks?|mark|علامات?|علامة|نمبر|نمره)?\s*\)\s*$/i, "")
        .trim();

      if (isRTL && fontLoaded) {
        const localizedNum = toNativeDigits(qNum, langKey);
        const marksSuffix = showMarksPerQuestion ? ` (${toNativeDigits(q.marks, langKey)} ${lbl.marks})` : "";
        const questionFullText = `${lbl.question} ${localizedNum}: ${cleanQuestionText}${marksSuffix}`;
        printRTLText(questionFullText, { align: "right" });
      } else {
        useEnglish(true);
        const marksSuffix = showMarksPerQuestion ? `  (${q.marks} marks)` : "";
        doc.text(
          `Q${qNum}. ${cleanQuestionText}${marksSuffix}`,
          contentLeft,
          doc.y,
          { align: "left", width: contentWidth }
        );
      }

      // Type-specific body rendering
      if (typeKey === "matching" && matchingCols && (matchingCols.leftItems.length > 0 || matchingCols.rightItems.length > 0)) {
        doc.moveDown(0.3);
        // Full-width single-line pairs: narrow prompt column (~35%) and wide
        // answer column (~65%) so long A/B/C/D entries reach the page edge.
        const leftColWidth = contentWidth * 0.35 - 6;
        const rightColWidth = contentWidth * 0.65 - 6;
        const leftColX = isRTL ? contentLeft + contentWidth * 0.65 + 6 : contentLeft;
        const rightColX = isRTL ? contentLeft : contentLeft + contentWidth * 0.35 + 6;

        applyFont(true);
        doc.fontSize(optionFontSizeFinal);
        const headerY = doc.y;
        if (isRTL && fontLoaded) {
          printRTLText(lbl.columnA, leftColX, headerY, { width: leftColWidth, align: "right" });
          printRTLText(lbl.columnB, rightColX, headerY, { width: rightColWidth, align: "right" });
          doc.y = Math.max(doc.y, headerY + doc.currentLineHeight() + 4);
        } else {
          useEnglish(true);
          doc.text(lbl.columnA, leftColX, headerY, { width: leftColWidth, align: "left" });
          doc.text(lbl.columnB, rightColX, headerY, { width: rightColWidth, align: "left" });
          doc.y = Math.max(doc.y, headerY + doc.currentLineHeight() + 4);
        }

        const pairCount = Math.max(matchingCols.leftItems.length, matchingCols.rightItems.length);
        applyFont(false);
        doc.fontSize(optionFontSizeFinal);

        for (let i = 0; i < pairCount; i++) {
          if (doc.y + doc.currentLineHeight() + 6 > doc.page.height - doc.page.margins.bottom) {
            doc.addPage();
          }
          const rowY = doc.y;
          const leftVal = matchingCols.leftItems[i];
          const rightVal = matchingCols.rightItems[i];
          const optLetter = lbl.options[i] ?? String.fromCharCode(65 + i);

          if (isRTL && fontLoaded) {
            if (leftVal) {
              printRTLText(`${toNativeDigits(i + 1, langKey)}. ${leftVal}`, leftColX, rowY, { width: leftColWidth, align: "right" });
            }
            const afterLeftY = doc.y;
            if (rightVal) {
              printRTLText(`${optLetter}. ${rightVal}`, rightColX, rowY, { width: rightColWidth, align: "right" });
            }
            doc.y = Math.max(afterLeftY, doc.y, rowY + doc.currentLineHeight() + 4);
          } else {
            useEnglish(false);
            if (leftVal) {
              doc.text(`${i + 1}. ${leftVal}`, leftColX, rowY, { width: leftColWidth, align: "left" });
            }
            const afterLeftY = doc.y;
            if (rightVal) {
              doc.text(`${optLetter}. ${rightVal}`, rightColX, rowY, { width: rightColWidth, align: "left" });
            }
            doc.y = Math.max(afterLeftY, doc.y, rowY + doc.currentLineHeight() + 4);
          }
        }
      } else if (optionList && optionList.length > 0) {
        doc.moveDown(0.15);
        applyFont(false);
        doc.fontSize(optionFontSizeFinal);
        for (let i = 0; i < optionList.length; i++) {
          const optLabel = lbl.options[i] ?? String.fromCharCode(65 + i);
          const optionVal = optionList[i] || "";
          if (isRTL && fontLoaded) {
            printRTLText(`${optLabel}.  ${optionVal}`, { align: "right" });
          } else {
            useEnglish(false);
            doc.text(`   ${optLabel}. ${optionVal}`, contentLeft, doc.y, { align: "left", width: contentWidth });
          }
        }
      } else if (typeKey === "short_answer") {
        // Leave clean writing lines for short-answer questions on physical paper
        const lineCount = Math.max(0, Math.min(8, Math.round(shortAnswerLines)));
        if (lineCount > 0) {
          doc.moveDown(0.5);
          const lineSpacing = Math.max(18, bodyFontSize * 1.6);
          for (let l = 0; l < lineCount; l++) {
            if (doc.y + lineSpacing > doc.page.height - doc.page.margins.bottom) {
              doc.addPage();
            }
            doc.y += lineSpacing * 0.6;
            doc
              .save()
              .lineWidth(0.4)
              .dash(2, { space: 2 })
              .moveTo(contentLeft, doc.y)
              .lineTo(contentLeft + contentWidth, doc.y)
              .stroke()
              .undash()
              .restore();
            doc.y += lineSpacing * 0.4;
          }
        }
      }

      doc.moveDown(0.9);
    }

    doc.moveDown(0.6);
  }

  // 5. Optional Appended Answer Key Page
  if (includeAnswerKey && answerKeyEntries.length > 0) {
    doc.addPage();
    applyFont(true);
    doc.fontSize(headerFontSize + 2);
    printRTLText(`${subjectName} — ${lbl.answerKeyTitle}`, { align: "center" });
    doc.moveDown(0.4);
    doc
      .save()
      .lineWidth(0.75)
      .moveTo(contentLeft, doc.y)
      .lineTo(contentLeft + contentWidth, doc.y)
      .stroke()
      .restore();
    doc.moveDown(0.8);

    const formatAnswerDisplay = (raw: string): string => {
      try {
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          return Object.entries(parsed as Record<string, unknown>)
            .map(([k, v]) => `${k} -> ${String(v)}`)
            .join(" | ");
        }
        if (Array.isArray(parsed)) {
          return parsed
            .map((item) => {
              if (Array.isArray(item) && item.length >= 2) return `${String(item[0])} -> ${String(item[1])}`;
              if (item && typeof item === "object") {
                return Object.entries(item as Record<string, unknown>)
                  .map(([k, v]) => `${k} -> ${String(v)}`)
                  .join(", ");
              }
              return String(item);
            })
            .join(" | ");
        }
      } catch {
        // Plain text answer
      }
      return raw;
    };

    doc.fontSize(bodyFontSize);
    for (const entry of answerKeyEntries) {
      if (doc.y + doc.currentLineHeight() + 10 > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
      }
      const displayAnswer = formatAnswerDisplay(entry.answer);
      if (isRTL && fontLoaded) {
        applyFont(false);
        const localizedNum = toNativeDigits(entry.num, langKey);
        printRTLText(`${lbl.question} ${localizedNum}: ${displayAnswer}`, { align: "right" });
      } else if (fallbackRtlFontLoaded && isRtlText(displayAnswer)) {
        printRTLText(`Q${entry.num}. ${displayAnswer}`, { align: "left" });
      } else {
        useEnglish(true);
        doc.text(`Q${entry.num}. `, contentLeft, doc.y, { continued: true, align: "left" });
        useEnglish(false);
        doc.text(displayAnswer, { align: "left", width: contentWidth });
      }
      doc.moveDown(0.35);
    }
  }

  // 6. Page Numbers Footer (Buffered Pages)
  if (showPageNumbers) {
    const range = doc.bufferedPageRange();
    const totalPages = range.count;
    for (let p = 0; p < totalPages; p++) {
      doc.switchToPage(range.start + p);
      const prevBottomMargin = doc.page.margins.bottom;
      const savedY = doc.y;
      doc.page.margins.bottom = 0;
      const footerY = doc.page.height - 32;
      doc.fontSize(9);
      if (isRTL && fontLoaded) {
        applyFont(false);
        const pageStr = `${lbl.pageLabel} ${toNativeDigits(p + 1, langKey)} ${lbl.ofLabel} ${toNativeDigits(totalPages, langKey)}`;
        printRTLText(pageStr, contentLeft, footerY, {
          width: contentWidth,
          align: "center",
        });
      } else {
        useEnglish(false);
        doc.text(`${lbl.pageLabel} ${p + 1} ${lbl.ofLabel} ${totalPages}`, contentLeft, footerY, {
          width: contentWidth,
          align: "center",
          lineBreak: false,
        });
      }
      doc.page.margins.bottom = prevBottomMargin;
      doc.y = savedY;
    }
  }

  doc.end();
}

// ─── Automated PDF Validation & Processing Pipeline ───────────────────────────

export interface PdfValidationResult {
  isValid: boolean;
  issues: string[];
  buffer: Buffer;
}

export function validateAndProcessPdf(
  buffer: Buffer,
  options?: Partial<PhysicalPaperOptions>
): PdfValidationResult {
  const issues: string[] = [];

  if (!Buffer.isBuffer(buffer) || buffer.length < 200) {
    issues.push("Generated PDF stream is empty or corrupt (< 200 bytes)");
    return { isValid: false, issues, buffer };
  }

  const sample = buffer.toString("binary", 0, Math.min(buffer.length, 4096));

  // Check PDF signature header
  if (!sample.startsWith("%PDF-")) {
    issues.push("Missing valid %PDF- magic signature header");
  }

  // Check EOF trailer
  const tail = buffer.toString("binary", Math.max(0, buffer.length - 2048));
  if (!tail.includes("%%EOF")) {
    issues.push("Truncated PDF structure: Missing %%EOF trailer marker");
  }

  // Validate critical paper option constraints
  if (options) {
    if (options.totalMarks !== undefined && options.totalMarks <= 0) {
      issues.push("Total marks must be a positive numeric value");
    }
    if (options.paperTime !== undefined && options.paperTime.trim() === "") {
      issues.push("Paper time field is empty or unformatted");
    }
  }

  return {
    isValid: issues.length === 0,
    issues,
    buffer,
  };
}

