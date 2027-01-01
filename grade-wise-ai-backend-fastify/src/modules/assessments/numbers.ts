/** Reads numbers as people and models write them, and works out simple calculations. */

const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";

/** Urdu, Arabic and Persian digits, other minus signs and raised digits, in plain characters. */
const toPlainCharacters = (text: string): string =>
  text
    .replace(/[\u0660-\u0669]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/\u066B/g, ".")
    .replace(/[\u2212\u2013\u2014]/g, "-")
    .replace(/([⁺⁻]?)([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (_, sign: string, digits: string) =>
      `^${sign === "⁻" ? "-" : ""}${[...digits].map((digit) => SUPERSCRIPTS.indexOf(digit)).join("")}`
    );

/** "1,234" or "12,34,567": commas between groups of digits. */
const GROUPED = /^([+-]?\d{1,3}(?:,\d{2,3})*,\d{3})(?=\D|$)/;

/** A number in any of the exam languages, such as "12.5", "۱۲٫۵", "1,234" or "1.6 × 10^-19". Null for anything else. */
export function readNumber(value: unknown): number | null {
  const text = toPlainCharacters(String(value ?? ""))
    .replace(/[\s\u200B-\u200F\u066C]+/g, "")
    .replace(GROUPED, (digits) => digits.replaceAll(",", ""))
    // Any other comma stands for the decimal point.
    .replace(/^([+-]?\d+),(\d+)(?=e|[×x*·]|$)/i, "$1.$2")
    .replace(/[×x*·]10\^\(?([+-]?\d+)\)?$/i, "e$1")
    .replace(/^([+-]?)10\^\(?([+-]?\d+)\)?$/, "$11e$2");
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

const inDegrees = (work: (radians: number) => number) => (degrees: number) => work((degrees * Math.PI) / 180);

const FUNCTIONS: Record<string, (value: number) => number> = {
  sqrt: Math.sqrt,
  sin: inDegrees(Math.sin),
  cos: inDegrees(Math.cos),
  tan: inDegrees(Math.tan),
  ln: Math.log,
  log10: Math.log10,
};
const TOKEN = /\s*(\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+|[a-z]+(?:10)?|[-+*/^()])/iy;
const MAX_LENGTH = 300;

function toTokens(text: string): string[] | null {
  const tokens: string[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < text.length) {
    const match = TOKEN.exec(text);
    if (!match?.[1]) return null;
    tokens.push(match[1].toLowerCase());
  }
  return tokens;
}

/**
 * The result of a calculation such as "0.5 * 9.8 * 2^2", or null when it is anything but that.
 * It knows only numbers, + - * / ^, brackets, pi and the functions above, so a text can never run as code.
 */
export function calculate(value: unknown): number | null {
  const given = String(value ?? "");
  if (given.length > MAX_LENGTH) return null;
  const text = toPlainCharacters(given)
    .replace(/=.*$/s, "")
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1")
    .replace(/[×·]/g, "*")
    .replace(/÷/g, "/")
    .replace(/\*\*/g, "^")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
    .trim();
  const tokens = toTokens(text);
  if (!tokens || tokens.length === 0) return null;

  let at = 0;
  const take = (...wanted: string[]): string | undefined => {
    const token = tokens[at];
    if (token === undefined || !wanted.includes(token)) return undefined;
    at++;
    return token;
  };
  // Anything that does not fit gives NaN, which stays NaN to the end.
  const readValue = (): number => {
    if (take("(")) {
      const inner = readSum();
      return take(")") ? inner : NaN;
    }
    const token = tokens[at++] ?? "";
    if (token === "pi") return Math.PI;
    if (Object.hasOwn(FUNCTIONS, token)) return tokens[at] === "(" ? FUNCTIONS[token]!(readValue()) : NaN;
    return /^[\d.]/.test(token) ? Number(token) : NaN;
  };
  const readPower = (): number => {
    const base = readValue();
    return take("^") ? base ** readSigned() : base;
  };
  const readSigned = (): number => {
    const sign = take("-", "+");
    if (!sign) return readPower();
    return sign === "-" ? -readSigned() : readSigned();
  };
  const readProduct = (): number => {
    let result = readSigned();
    for (let sign = take("*", "/"); sign; sign = take("*", "/")) result = sign === "*" ? result * readSigned() : result / readSigned();
    return result;
  };
  const readSum = (): number => {
    let result = readProduct();
    for (let sign = take("+", "-"); sign; sign = take("+", "-")) result = sign === "+" ? result + readProduct() : result - readProduct();
    return result;
  };
  const result = readSum();
  return at === tokens.length && Number.isFinite(result) ? result : null;
}

/** How large the error of a rounded number can be: half of its last digit. */
function roundingError(text: string): number {
  const [digits = "", exponent = "0"] = text.toLowerCase().split("e");
  const decimals = digits.split(".")[1]?.length ?? 0;
  return 0.5 * 10 ** (Number(exponent) - decimals);
}

/** Rounding may change a result by no more than this part of it: otherwise too few digits are left to mark fairly. */
const MAX_ROUNDING = 0.01;

/** Whether `stated` is what the calculation gives, rounded at most a little. */
export function isResultOf(stated: number, calculated: number): boolean {
  const difference = Math.abs(stated - calculated);
  const size = Math.abs(calculated);
  return difference <= size * 1e-9 || (difference <= roundingError(String(stated)) * (1 + 1e-9) && difference <= size * MAX_ROUNDING);
}
