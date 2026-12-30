/** Detects, reorders and wraps right-to-left text for PDFKit. */
const RTL_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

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
  const flushLtr = () => {
    if (currentLtr.trim()) tokens.push(currentLtr.trim());
    currentLtr = "";
  };
  const words = line.split(/[ \t\r\n]+/);

  for (const word of words) {
    if (!word) continue;

    const isQuestionNumber =
      /^[:.]?[\d\u0660-\u0669\u06F0-\u06F9]+[:.]?$/.test(word) && /[:.]/.test(word);
    const isParenthesizedNumber =
      /^\([\d\u0660-\u0669\u06F0-\u06F9]+\)$|^\[[\d\u0660-\u0669\u06F0-\u06F9]+\]$/.test(word);

    if (isParenthesizedNumber) {
      flushLtr();
      tokens.push(prepareRtlWord(word));
    } else if (isRtlText(word)) {
      flushLtr();
      tokens.push(prepareRtlWord(word));
    } else if (isQuestionNumber) {
      flushLtr();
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

  flushLtr();

  return tokens;
};

// Wraps an RTL text paragraph into lines respecting maxWidth, then reverses tokens per line for PDFKit
export const wrapRtlParagraph = (
  doc: PDFKit.PDFDocument,
  text: string,
  maxWidth?: number
): string[] => {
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
export const wrapMixedParagraph = (
  doc: PDFKit.PDFDocument,
  text: string,
  maxWidth?: number
): string[] => {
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
