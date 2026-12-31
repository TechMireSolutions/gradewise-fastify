/**
 * Turns formula code that AI models write into plain symbols, for display only: stored text and
 * submitted answers keep the code. The rules are those of printed papers, in the backend's
 * `utils/pdf/plain-math.ts`; change both together (`plainMath.test.js` compares them).
 */

const SYMBOLS = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", varepsilon: "ε", zeta: "ζ", eta: "η",
  theta: "θ", iota: "ι", kappa: "κ", lambda: "λ", mu: "μ", nu: "ν", xi: "ξ", pi: "π", rho: "ρ",
  sigma: "σ", tau: "τ", upsilon: "υ", phi: "φ", varphi: "φ", chi: "χ", psi: "ψ", omega: "ω",
  Gamma: "Γ", Delta: "Δ", Theta: "Θ", Lambda: "Λ", Xi: "Ξ", Pi: "Π", Sigma: "Σ", Phi: "Φ", Psi: "Ψ", Omega: "Ω",
  times: "×", div: "÷", pm: "±", mp: "∓", cdot: "·", ast: "*", le: "≤", leq: "≤", ge: "≥", geq: "≥",
  ne: "≠", neq: "≠", approx: "≈", equiv: "≡", sim: "~", propto: "∝", infty: "∞", partial: "∂", nabla: "∇",
  sum: "∑", prod: "∏", int: "∫", oint: "∮", to: "→", rightarrow: "→", longrightarrow: "→", leftarrow: "←",
  leftrightarrow: "↔", rightleftharpoons: "⇌", Rightarrow: "⇒", Leftrightarrow: "⇔", implies: "⇒", iff: "⇔",
  in: "∈", notin: "∉", subset: "⊂", subseteq: "⊆", cup: "∪", cap: "∩", emptyset: "∅", forall: "∀", exists: "∃",
  angle: "∠", perp: "⊥", parallel: "∥", therefore: "∴", because: "∵", degree: "°", circ: "°", hbar: "ℏ",
  ldots: "…", dots: "…", cdots: "…", prime: "′", ell: "ℓ", quad: " ", qquad: " ",
  // Functions are written as words.
  sin: "sin", cos: "cos", tan: "tan", cot: "cot", sec: "sec", csc: "csc", log: "log", ln: "ln", exp: "exp",
  lim: "lim", max: "max", min: "min",
};

const toMap = (from, to) => new Map([...from].map((ch, i) => [ch, [...to][i]]));
const SUPERSCRIPT = toMap("0123456789+-=()abcdefghijklmnoprstuvwxyz", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ");
const SUBSCRIPT = toMap("0123456789+-=()aehijklmnoprstuvx", "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ");

/** Raises or lowers `text`, or marks it with `sign` when some of it has no such character. */
function shift(text, characters, sign) {
  const inner = text.trim();
  if (/^[°′]+$/.test(inner)) return inner;
  const shifted = [...inner.replace(/\s+/g, "")].map((ch) => characters.get(ch));
  if (shifted.every((ch) => ch !== undefined)) return shifted.join("");
  return [...inner].length > 1 ? `${sign}(${inner})` : `${sign}${inner}`;
}

/** Keeps the parts of a fraction together once the line between them is gone. */
const group = (text) => (/^[\p{L}\p{N}.]+$/u.test(text.trim()) ? text.trim() : `(${text.trim()})`);

const ROOTS = { "3": "∛", "4": "∜" };

function convertCommands(input) {
  let text = input
    .replace(/\\(?:left|right|displaystyle|limits)(?![A-Za-z])\s*/g, "")
    .replace(/\\[,;:! ]/g, " ")
    .replace(/\\([A-Za-z]+)(?![A-Za-z])/g, (whole, name) => SYMBOLS[name] ?? whole)
    .replace(/\^\s*([°′])/g, "$1");
  // Innermost braces first, so that nested fractions and roots come out right.
  for (let previous = ""; previous !== text; ) {
    previous = text;
    text = text
      .replace(/\\(?:text|textbf|textit|mathrm|mathbf|mathit|operatorname|vec|overline|bar|hat)\s*\{([^{}]*)\}/g, "$1")
      .replace(/\^\s*\{([^{}]*)\}/g, (_, inner) => shift(inner, SUPERSCRIPT, "^"))
      .replace(/_\s*\{([^{}]*)\}/g, (_, inner) => shift(inner, SUBSCRIPT, "_"))
      .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}(?=(\s*[\p{L}\p{N}(\\])?)/gu, (_, top, bottom, next) => {
        const fraction = `${group(top)}/${group(bottom)}`;
        // "1/2x" could be read as 1 over 2x.
        return next ? `(${fraction})` : fraction;
      })
      .replace(/\\sqrt\s*(?:\[([^\]]*)\])?\s*\{([^{}]*)\}/g, (_, degree, inner) =>
        `${degree ? (ROOTS[degree] ?? `${shift(degree, SUPERSCRIPT, "")}√`) : "√"}${group(inner)}`
      );
  }
  return text;
}

/** "x^2" and "H_2O" as they are often typed without any other code. */
const convertShortForms = (text) =>
  text
    .replace(/(?<=[\p{L}\p{N})\]])\^(-?\d+|[a-z](?![A-Za-z]))/gu, (_, power) => shift(power, SUPERSCRIPT, "^"))
    .replace(/(?<![\p{L}\p{N}_])([A-Za-z]{1,2})_(\d+)(?![_\d])/gu, (_, name, index) => name + shift(index, SUBSCRIPT, "_"));

/** Between two dollar signs: a formula, or only prices, as in "$5 and $10"? */
const isFormula = (text) => /[\\^_{}]/.test(text) || !/[A-Za-z]{2}|^\s|\s$|^[\d.,]*$/.test(text);

function convertFormula(text) {
  return convertShortForms(convertCommands(text))
    .replace(/_([a-z0-9])/g, (_, index) => shift(index, SUBSCRIPT, "_"))
    .replace(/[{}]/g, "");
}

export function toPlainText(text) {
  if (!/[\\$^_*]/.test(text)) return text;
  const withFormulas = text
    .replace(/\$\$([^$]+)\$\$|\\\((.+?)\\\)|\\\[(.+?)\\\]/gs, (_, a, b, c) =>
      convertFormula(a ?? b ?? c ?? "").trim()
    )
    .replace(/\$([^$\n]+)\$/g, (whole, inner) => (isFormula(inner) ? convertFormula(inner) : whole));
  return convertShortForms(convertCommands(withFormulas)).replace(
    /(?<![\w*])\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*(?![\w*])/g,
    "$1"
  );
}

/** Arabic, Urdu and Persian text. The digits of Urdu and Persian are left out: their formulas run left to right. */
const RTL_CHARACTER = /(?![۰-۹])\p{Script_Extensions=Arabic}/u;
const RTL_STRETCH = /((?:(?![۰-۹])\p{Script_Extensions=Arabic})+)/u;

/** Signs that a stretch is a formula and not a word or number, which read correctly by themselves. */
const FORMULA_SIGNS = [
  /[\p{Sm}\p{No}^/\\⇌°′]/u,
  // "x - 3" and "2 * (a", but not a range such as "5-10".
  /[A-Za-z)]\s*[-*]\s*[\p{L}\p{N}(]|\p{N}\s*[-*]\s*[A-Za-z(]/u,
  // "-5" and "(3, 4)".
  /(?<![\p{L}\p{N}]\s*)-\p{N}/u,
  /\(\s*-?[\p{N}.]+\s*,\s*-?[\p{N}.]+/u,
];
const looksLikeFormula = (text) => FORMULA_SIGNS.some((sign) => sign.test(text));

// Punctuation, and operators that join the formula to the words beside it, belong to the sentence.
const LEADING_SENTENCE = /^(?:[\s.,:;!?"'«»…]|[\p{Sm}\-/*](?=\s))+/u;
const TRAILING_SENTENCE = /(?:[\s.,:;!?"'«»…]|(?<=\s)[\p{Sm}\-/*])+$/u;

const count = (text, character) => text.split(character).length - 1;

/** Splits a stretch into the formula and what surrounds it: "(حيث x = 1)" keeps its last bracket outside. */
function trimToFormula(stretch) {
  let start = LEADING_SENTENCE.exec(stretch)?.[0].length ?? 0;
  let end = stretch.length;
  for (let previous = -1; previous !== end - start; ) {
    previous = end - start;
    const formula = stretch.slice(start, end);
    end -= TRAILING_SENTENCE.exec(formula)?.[0].length ?? 0;
    const inner = stretch.slice(start, end);
    if (inner.endsWith(")") && count(inner, ")") > count(inner, "(")) end -= 1;
    else if (inner.startsWith("(") && count(inner, "(") > count(inner, ")")) start += 1;
  }
  return [stretch.slice(0, start), stretch.slice(start, end), stretch.slice(end)];
}

/**
 * Splits plain text into `{ text, isFormula }` runs. Formulas must be laid out left to right on
 * their own, or a right-to-left exam shows "2x + 3" as "3 + 2x".
 */
export function splitFormulaRuns(text) {
  if (!text) return [];
  if (!RTL_CHARACTER.test(text)) return [{ text, isFormula: looksLikeFormula(text) }];

  const runs = [];
  const add = (part, isFormula) => {
    if (!part) return;
    const last = runs.at(-1);
    if (last && !last.isFormula && !isFormula) last.text += part;
    else runs.push({ text: part, isFormula });
  };
  text.split(RTL_STRETCH).forEach((stretch, index) => {
    if (index % 2 === 1) return add(stretch, false);
    const [before, formula, after] = trimToFormula(stretch);
    add(before, false);
    add(formula, looksLikeFormula(formula));
    add(after, false);
  });
  return runs;
}
