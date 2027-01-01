/** Detects, reorders and wraps right-to-left text for PDFKit. */

/** The width of a text in the current font and size. */
type Measure = (text: string) => number;

const RTL_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

/** Stands for a space at which a line must not be broken, as in "(5 marks)". */
export const NO_BREAK = "\uE000";
const showSpaces = (text: string) => text.replaceAll(NO_BREAK, " ");

export function isRtlText(str: string): boolean {
  return RTL_REGEX.test(str);
}

/** Whether a paragraph is read from the right: its first letter says so. */
export function startsRtl(text: string): boolean {
  return isRtlText(/\p{L}/u.exec(text)?.[0] ?? "");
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

const MIRRORED: Record<string, string> = { "(": ")", ")": "(", "[": "]", "]": "[", "«": "»", "»": "«", "‹": "›", "›": "‹" };

/** Numbers, dates and times in any digits, with a percent sign: "1947", "3.5", "12:30", "50%". */
const NUMBER = /[\d\u0660-\u0669\u06F0-\u06F9]+(?:[.,:/\u066B\u066C-][\d\u0660-\u0669\u06F0-\u06F9]+)*%?/g;

/**
 * fontkit draws a word with right-to-left letters backwards, digits included. Numbers are
 * reversed here first so that they read correctly, and brackets and quotes are mirrored.
 */
export const prepareRtlWord = (word: string): string =>
  word
    .replace(/[()[\]«»‹›]/g, (ch) => MIRRORED[ch]!)
    .replace(NUMBER, (number) => (isRtlText(word) ? [...number].reverse().join("") : number));

// Tokenizes line into logical chunks:
// Pure LTR runs (Latin letters, numbers, code symbols, inner spaces) stay together as single atomic tokens
// RTL words are separated with BiDi bracket & native-digit preparation
const tokenizeBiDiLine = (line: string): string[] => {
  const tokens: string[] = [];
  let currentLtr = "";
  const isPunctuation = (word = "") => /^[^\p{L}\p{N}]+$/u.test(word);
  // Punctuation at either end of a Latin run belongs to the sentence around it.
  const flushLtr = () => {
    const run = currentLtr.split(" ").filter(Boolean);
    currentLtr = "";
    const trailing: string[] = [];
    while (isPunctuation(run[0])) tokens.push(prepareRtlWord(run.shift()!));
    while (isPunctuation(run.at(-1))) trailing.unshift(prepareRtlWord(run.pop()!));
    if (run.length > 0) tokens.push(run.join(" "));
    tokens.push(...trailing);
  };
  const words = line
    // "Weight)۔" is a Latin word and an Urdu full stop.
    .replace(/([A-Za-z0-9][)\]%"'.]*)([۔،؟؛]+)(?=\s|$)/g, "$1 $2")
    // The full stop of a sentence that ends in a formula or a Latin word.
    .replace(/([^\s.])\.(?=\s*(?:\(|$))/g, (whole, before: string) => (isRtlText(before) ? whole : `${before} .`))
    // The full stop after a blank.
    .replace(/(_)([.:۔،؟؛]+)(?=\s|$)/g, "$1 $2")
    .split(/[ \t\r\n]+/);

  for (const [index, word] of words.entries()) {
    if (!word) continue;
    // A mark such as "II." before a statement is read from the right too, so its dot comes after it, on the left.
    if (index === 0 && /^[A-Z]{1,3}\.$/.test(word)) {
      tokens.push(`.${word.slice(0, -1)}`);
      continue;
    }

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

/** Puts the tokens of one line in the order they are drawn, from left to right. */
const toVisualLine = (tokens: string[]): string =>
  [...tokens]
    .reverse()
    .map((token) => (isRtlText(token) ? token.split(NO_BREAK).reverse().join(" ") : showSpaces(token)))
    .join(" ");

/**
 * Puts one line of a left-to-right paper in the order it is drawn: words of a
 * right-to-left phrase are reversed, and everything around them stays in place.
 */
export function reorderMixedLine(line: string): string {
  const words = line.split(" ");
  const result: string[] = [];
  let phrase: string[] = [];
  const flush = () => {
    // Punctuation after the phrase belongs to the line, not to the phrase.
    const trailing: string[] = [];
    while (phrase.length > 0 && !isRtlText(phrase.at(-1)!)) trailing.unshift(phrase.pop()!);
    result.push(...phrase.reverse().map(prepareRtlWord), ...trailing);
    phrase = [];
  };
  for (const word of words) {
    const continuesPhrase = phrase.length > 0 && /^[^\p{L}\p{N}]*$/u.test(word);
    if (isRtlText(word) || continuesPhrase) {
      phrase.push(word);
    } else {
      flush();
      result.push(word);
    }
  }
  flush();
  return result.join(" ");
}

// Wraps an RTL text paragraph into lines respecting maxWidth, then reverses tokens per line for PDFKit
export const wrapRtlParagraph = (
  measure: Measure,
  text: string,
  maxWidth?: number
): string[] => {
  const paragraphs = text.split("\n");
  const resultLines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      resultLines.push("");
      continue;
    }

    if (!isRtlText(para)) {
      resultLines.push(...wrapMixedParagraph(measure, para, maxWidth));
      continue;
    }

    const tokens = tokenizeBiDiLine(para);
    let currentTokens: string[] = [];

    // A run of Latin words counts as one token, so a long one is broken up first.
    const fitted = tokens.flatMap((token) =>
      isRtlText(token) ? [token] : wrapMixedParagraph(measure, token, maxWidth)
    );
    for (const token of fitted) {
      const candidateTokens = [...currentTokens, token];
      const candidateStr = candidateTokens.join(" ");
      const width = measure(candidateStr);

      if (maxWidth && maxWidth > 0 && width > maxWidth && currentTokens.length > 0) {
        resultLines.push(toVisualLine(currentTokens));
        currentTokens = [token];
      } else {
        currentTokens.push(token);
      }
    }

    if (currentTokens.length > 0) {
      resultLines.push(toVisualLine(currentTokens));
    }
  }

  return resultLines;
};

/** Breaks a word that is wider than a whole line, such as a web address. */
function splitLongWord(measure: Measure, word: string, maxWidth: number): string[] {
  if (measure(word) <= maxWidth) return [word];
  const parts: string[] = [];
  let current = "";
  for (const ch of word) {
    if (current && measure(current + ch) > maxWidth) {
      parts.push(current);
      current = ch;
    } else {
      current += ch;
    }
  }
  if (current) parts.push(current);
  return parts;
}

/** Wraps text of a left-to-right paper. `reorderMixedLine` then places its RTL words. */
export const wrapMixedParagraph = (
  measure: Measure,
  text: string,
  maxWidth?: number
): string[] => {
  const resultLines: string[] = [];
  for (const para of text.split("\n")) {
    if (!para.trim()) {
      resultLines.push("");
      continue;
    }
    if (!maxWidth || maxWidth <= 0 || measure(para) <= maxWidth) {
      resultLines.push(showSpaces(para));
      continue;
    }
    let current = "";
    const pieces = para
      .split(/([ \t\r\n]+)/)
      .filter(Boolean)
      .flatMap((piece) => splitLongWord(measure, piece, maxWidth));
    for (const piece of pieces) {
      const candidate = current + piece;
      if (current.trim() && measure(candidate) > maxWidth) {
        resultLines.push(showSpaces(current.trimEnd()));
        current = /^\s+$/.test(piece) ? "" : piece;
      } else {
        current = candidate;
      }
    }
    if (current.trim()) resultLines.push(showSpaces(current.trimEnd()));
  }
  return resultLines;
};
