const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";

/** Urdu, Arabic and Persian digits, other minus signs and raised digits, in plain characters. */
const toPlainCharacters = (text) =>
  text
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, ".")
    .replace(/[\u2212\u2013\u2014]/g, "-")
    .replace(/([⁺⁻]?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, sign, digits) =>
      `^${sign === "⁻" ? "-" : ""}${[...digits].map((digit) => SUPERSCRIPTS.indexOf(digit)).join("")}`
    );

/**
 * A number as a student may write it, such as "12.5", "۱۲٫۵", "1,234" or "1.6 × 10^-19", or null.
 * The server marks by the same rules (`numbers.ts`); both are tested with its `numbers.cases.json`.
 */
export function readNumber(value) {
  const text = toPlainCharacters(String(value ?? ""))
    .replace(/[\s\u200B-\u200F\u066C]+/g, "")
    // "1,234" or "12,34,567": commas between groups of digits. Any other comma stands for the decimal point.
    .replace(/^([+-]?\d{1,3}(?:,\d{2,3})*,\d{3})(?=\D|$)/, (digits) => digits.replaceAll(",", ""))
    .replace(/^([+-]?\d+),(\d+)(?=e|[×x*·]|$)/i, "$1.$2")
    .replace(/[×x*·]10\^\(?([+-]?\d+)\)?$/i, "e$1")
    .replace(/^([+-]?)10\^\(?([+-]?\d+)\)?$/, "$11e$2");
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}
