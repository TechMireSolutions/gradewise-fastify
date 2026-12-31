/** Turns formula code that AI models write into plain symbols, since a PDF prints it as typed. */

const SYMBOLS: Record<string, string> = {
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

const toMap = (from: string, to: string) => new Map([...from].map((ch, i) => [ch, [...to][i]!]));
const SUPERSCRIPT = toMap("0123456789+-=()abcdefghijklmnoprstuvwxyz", "⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻ");
const SUBSCRIPT = toMap("0123456789+-=()aehijklmnoprstuvx", "₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ");

/** Raises or lowers `text`, or marks it with `sign` when some of it has no such character. */
function shift(text: string, characters: Map<string, string>, sign: string): string {
  const inner = text.trim();
  if (/^[°′]+$/.test(inner)) return inner;
  const shifted = [...inner.replace(/\s+/g, "")].map((ch) => characters.get(ch));
  if (shifted.every((ch) => ch !== undefined)) return shifted.join("");
  return [...inner].length > 1 ? `${sign}(${inner})` : `${sign}${inner}`;
}

/** Keeps the parts of a fraction together once the line between them is gone. */
const group = (text: string) => (/^[\p{L}\p{N}.]+$/u.test(text.trim()) ? text.trim() : `(${text.trim()})`);

const ROOTS: Record<string, string> = { "3": "∛", "4": "∜" };

function convertCommands(input: string): string {
  let text = input
    .replace(/\\(?:left|right|displaystyle|limits)(?![A-Za-z])\s*/g, "")
    .replace(/\\[,;:! ]/g, " ")
    .replace(/\\([A-Za-z]+)(?![A-Za-z])/g, (whole, name: string) => SYMBOLS[name] ?? whole)
    .replace(/\^\s*([°′])/g, "$1");
  // Innermost braces first, so that nested fractions and roots come out right.
  for (let previous = ""; previous !== text; ) {
    previous = text;
    text = text
      .replace(/\\(?:text|textbf|textit|mathrm|mathbf|mathit|operatorname|vec|overline|bar|hat)\s*\{([^{}]*)\}/g, "$1")
      .replace(/\^\s*\{([^{}]*)\}/g, (_, inner: string) => shift(inner, SUPERSCRIPT, "^"))
      .replace(/_\s*\{([^{}]*)\}/g, (_, inner: string) => shift(inner, SUBSCRIPT, "_"))
      .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}(?=(\s*[\p{L}\p{N}(\\])?)/gu, (_, top: string, bottom: string, next?: string) => {
        const fraction = `${group(top)}/${group(bottom)}`;
        // "1/2x" could be read as 1 over 2x.
        return next ? `(${fraction})` : fraction;
      })
      .replace(/\\sqrt\s*(?:\[([^\]]*)\])?\s*\{([^{}]*)\}/g, (_, degree: string | undefined, inner: string) =>
        `${degree ? (ROOTS[degree] ?? `${shift(degree, SUPERSCRIPT, "")}√`) : "√"}${group(inner)}`
      );
  }
  return text;
}

/** "x^2" and "H_2O" as they are often typed without any other code. */
const convertShortForms = (text: string): string =>
  text
    .replace(/(?<=[\p{L}\p{N})\]])\^(-?\d+|[a-z](?![A-Za-z]))/gu, (_, power: string) => shift(power, SUPERSCRIPT, "^"))
    .replace(/(?<![\p{L}\p{N}_])([A-Za-z]{1,2})_(\d+)(?![_\d])/gu, (_, name: string, index: string) => name + shift(index, SUBSCRIPT, "_"));

/** Between two dollar signs: a formula, or only prices, as in "$5 and $10"? */
const isFormula = (text: string) => /[\\^_{}]/.test(text) || !/[A-Za-z]{2}|^\s|\s$|^[\d.,]*$/.test(text);

function convertFormula(text: string): string {
  return convertShortForms(convertCommands(text))
    .replace(/_([a-z0-9])/g, (_, index: string) => shift(index, SUBSCRIPT, "_"))
    .replace(/[{}]/g, "");
}

export function toPlainText(text: string): string {
  if (!/[\\$^_*]/.test(text)) return text;
  const withFormulas = text
    .replace(/\$\$([^$]+)\$\$|\\\((.+?)\\\)|\\\[(.+?)\\\]/gs, (_, a?: string, b?: string, c?: string) =>
      convertFormula(a ?? b ?? c ?? "").trim()
    )
    .replace(/\$([^$\n]+)\$/g, (whole, inner: string) => (isFormula(inner) ? convertFormula(inner) : whole));
  return convertShortForms(convertCommands(withFormulas)).replace(
    /(?<![\w*])\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*(?![\w*])/g,
    "$1"
  );
}

/** Formula commands that could not be turned into symbols. */
export const findFormulaCode = (text: string): string[] => text.match(/\\[A-Za-z]{2,}/g) ?? [];

/** A teacher's or AI's text as it goes on any paper: plain symbols, and no invisible characters but the half-space of Persian. */
export const toCleanText = (text: string): string =>
  toPlainText(text)
    .replace(/[\u200B\u200D-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/[\u00A0\u202F\u2009]/g, " ");
