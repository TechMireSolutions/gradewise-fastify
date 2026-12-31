import { splitFormulaRuns } from "./plainMath.js";

const ARABIC_FONT = "NotoSansArabic";
const SYMBOL_FONT = "DejaVuSans";
const ARABIC_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFC]/;

/** Text whose first letter is read from the right, as in "1. سلام". */
const STARTS_RTL = /^\P{L}*\p{Script=Arabic}/u;

/** Characters that the PDF's built-in fonts lack: all but the Windows Latin set. */
const NOT_BUILT_IN = /[^\x00-\x7E\xA0-\xFF€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/;
/** Characters that the Arabic font lacks, such as "²", "≤" and "π". */
const NOT_IN_ARABIC_FONT =
  /([^\x00-\x7E\xA0-\xA3\xA5\xA7-\xAB\xAE-\xB0\xB4\xB6-\xB8\xBA\xBB\xBF-\xFF\u0600-\u06FF\u0750-\u077F\u200B-\u200F\u2010-\u2026\uFB50-\uFDFF\uFE70-\uFEFF]+)/;

/** jsPDF settings that lay a line out from the right, keeping numbers and Latin words readable. */
const RIGHT_TO_LEFT = {
  isInputVisual: false,
  isOutputVisual: true,
  isInputRtl: true,
  isOutputRtl: false,
  isSymmetricSwapping: true,
};

/** Letters that jsPDF replaces with one character: lam with alef, and the word Allah. */
const lettersIn = (shaped, letter) => {
  if (shaped === letter) return 1;
  if (shaped === "\uFDF2") return 4;
  return /[\uFEF5-\uFEFC]/.test(shaped) ? 2 : 1;
};

/**
 * Gives each letter its joined shape. jsPDF takes vowel marks for letters, so they are set aside
 * while shaping and then put back on their letters. It also joins a letter to the punctuation
 * after it, so a non-joiner separates the two while shaping and is then removed.
 */
export function shapeArabic(doc, text) {
  const letters = text.replace(/(?=[؟،؛۔:])/g, "\u200C").match(/\P{Mn}\p{Mn}*|\p{Mn}+/gu) ?? [];
  const bases = letters.map((letter) => letter.replace(/\p{Mn}+/gu, ""));
  const marks = letters.map((letter) => letter.replace(/\P{Mn}+/gu, ""));
  let position = 0;
  const shaped = Array.from(doc.processArabic(bases.join("")), (character) => {
    // Marks without a letter before them have an empty base.
    let leading = "";
    while (bases[position] === "") leading += marks[position++];
    const end = position + lettersIn(character, bases[position]);
    const own = marks.slice(position, end).join("");
    position = end;
    return leading + character + doc.processArabic(own);
  });
  return (shaped.join("") + marks.slice(position).join("")).replaceAll("\u200C", "");
}

async function embedFont(doc, name, url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load the report font (${response.status})`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = "";
  for (let start = 0; start < bytes.length; start += 8192) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  }
  doc.addFileToVFS(`${name}.ttf`, binary);
  doc.addFont(`${name}.ttf`, name, "normal");
}

/**
 * The fonts that a report with this `text` needs: the main one, or undefined for the built-in
 * one, and whether some characters need the symbol font as well.
 */
export function chooseReportFonts(text, isRtl) {
  if (isRtl || ARABIC_SCRIPT.test(text)) {
    return { main: ARABIC_FONT, hasExtraSymbols: NOT_IN_ARABIC_FONT.test(text) };
  }
  return { main: NOT_BUILT_IN.test(text) ? SYMBOL_FONT : undefined, hasExtraSymbols: false };
}

/** Loads the fonts that `text` needs, sets the main one and returns its name. */
export async function setReportFonts(doc, text, isRtl) {
  const { main, hasExtraSymbols } = chooseReportFonts(text, isRtl);
  if (main === ARABIC_FONT) await embedFont(doc, ARABIC_FONT, "/fonts/NotoSansArabic-Regular.ttf");
  if (main === SYMBOL_FONT || hasExtraSymbols) await embedFont(doc, SYMBOL_FONT, "/fonts/DejaVuSans.ttf");
  if (main) doc.setFont(main, "normal");
  return main;
}

/** Words read from the right inside a line that is read from the left. */
const RTL_WORDS = /(\p{Script=Arabic}+(?:[\s،؛]+\p{Script=Arabic}+)*)/u;

/** Punctuation that ends a sentence whose last words are Latin or a formula, as in "F = ma." */
const CLOSING_PUNCTUATION = /([.,:;!?]+\s*)$/;

/**
 * The parts of a line that are drawn one by one, in reading order: `{ text, isRtl, needsSymbols }`.
 * jsPDF orders the words of a line read from the right, but not those inside one read from the left.
 * `isLatinText` says that the line belongs to a text without Arabic script, which keeps its own order.
 */
export function getLineParts(line, isRtlLine = true, isLatinText = false) {
  const runs = isRtlLine && !ARABIC_SCRIPT.test(line)
    ? (isLatinText ? [line] : line.split(CLOSING_PUNCTUATION)).map((text, index) => ({ text, isFormula: index === 0 }))
    : splitFormulaRuns(line);
  return runs
    .flatMap(({ text, isFormula }) => (isFormula ? [text] : text.split(NOT_IN_ARABIC_FONT)))
    .flatMap((text) => (isRtlLine ? [text] : text.split(RTL_WORDS)))
    .filter(Boolean)
    .map((text) => ({ text, isRtl: ARABIC_SCRIPT.test(text), needsSymbols: NOT_IN_ARABIC_FONT.test(text) }));
}

/** Writes one line in a report whose main font is the Arabic one. `x` is its right edge, or its left for `isRtl: false`. */
function drawLine(doc, line, x, y, { isRtl, isLatinText, ...options }) {
  let position = x;
  for (const part of getLineParts(line, isRtl, isLatinText)) {
    doc.setFont(part.needsSymbols ? SYMBOL_FONT : ARABIC_FONT, "normal");
    const text = part.isRtl ? shapeArabic(doc, part.text) : part.text;
    const width = doc.getTextWidth(text);
    if (isRtl) position -= width;
    doc.text(text, position, y, { ...options, ...(part.isRtl && RIGHT_TO_LEFT) });
    if (!isRtl) position += width;
  }
  doc.setFont(ARABIC_FONT, "normal");
}

/** Writes a line of the report outside its tables. */
export function writeText(doc, text, x, y, options = {}) {
  const isRtlText = STARTS_RTL.test(text) || (options.align === "right" && ARABIC_SCRIPT.test(text));
  if (doc.getFont().fontName === ARABIC_FONT && options.align !== "center" && NOT_IN_ARABIC_FONT.test(text)) {
    drawLine(doc, text, x, y, { isRtl: options.align === "right" });
    return;
  }
  doc.text(shapeArabic(doc, text), x, y, { ...(isRtlText && RIGHT_TO_LEFT), ...options });
}

/**
 * autoTable hooks for cells that it cannot draw itself: those read from the right, whose lines
 * jsPDF would print in the wrong order, and those with symbols from another font.
 */
export function getCellHooks(doc) {
  const linesByCell = new WeakMap();
  return {
    willDrawCell: ({ cell }) => {
      const text = cell.text.join(" ");
      if (cell.styles.font !== ARABIC_FONT || !(ARABIC_SCRIPT.test(text) || NOT_IN_ARABIC_FONT.test(text))) return;
      linesByCell.set(cell, cell.text);
      cell.text = [""];
    },
    didDrawCell: ({ cell }) => {
      const lines = linesByCell.get(cell);
      if (!lines) return;
      const lineHeight = (cell.styles.fontSize / doc.internal.scaleFactor) * doc.getLineHeightFactor();
      const isRtl = cell.styles.halign === "right" || STARTS_RTL.test(lines.join(" "));
      // An answer without Arabic script is a Latin text of its own, not the end of a sentence.
      const isLatinText = !ARABIC_SCRIPT.test(lines.join(" "));
      const x = isRtl ? cell.x + cell.width - cell.padding("right") : cell.x + cell.padding("left");
      lines.forEach((line, index) => {
        drawLine(doc, line, x, cell.y + cell.padding("top") + index * lineHeight, {
          isRtl,
          isLatinText,
          baseline: "top",
        });
      });
    },
  };
}
