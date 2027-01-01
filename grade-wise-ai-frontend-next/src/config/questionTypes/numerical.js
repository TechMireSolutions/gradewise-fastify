/** How far from the right number an answer may be. The limits are the backend's. */
export const MARGIN_KINDS = [
  { value: "exact", label: "Exact number only", hint: "12.5 and 12.50 are the same number." },
  { value: "amount", label: "Within an amount", max: 1_000_000, inputLabel: "Amount (±)", hint: "±0.5 accepts 12 to 13 when the answer is 12.5." },
  { value: "percent", label: "Within a percentage", max: 50, inputLabel: "Percentage (±)", hint: "±1% accepts 99 to 101 when the answer is 100." },
];

const getMargin = (rule) => rule.marking?.margin ?? { kind: "exact" };

const describeMargin = ({ kind, value }) => (kind === "percent" ? `±${value}%` : `±${value}`);

/** What is wrong with a margin in the form, or null. */
export function getMarginError(margin) {
  const { max } = MARGIN_KINDS.find(({ value }) => value === margin?.kind) ?? {};
  if (!max) return null;
  const value = String(margin.value ?? "").trim() === "" ? Number.NaN : Number(margin.value);
  return value > 0 && value <= max ? null : `Enter a number above 0, up to ${max.toLocaleString("en")}.`;
}

/** As the API takes it: an exact number has no value. */
export const toPayloadMargin = ({ kind, value }) => (kind === "exact" ? { kind } : { kind, value: Number(value) });

export const numerical = {
  settingsName: "numerical",
  label: "Numerical",
  shortLabel: "Number",
  description: "Calculations answered with one number",
  barClass: "bg-series-9",
  defaults: { count: 3, seconds: 120, marks: 2 },
  suggestions: [
    "Use everyday values and units.",
    "Say how to round the answer.",
    "Ask for two or three steps of calculation.",
  ],
  info: {
    text: "Students type one number. The app recalculates each answer before the exam is used, and marks without AI.",
    className: "border-primary/25 bg-primary/5 text-primary",
  },
  marking: {
    setting: "margin",
    default: { kind: "percent", value: 1 },
    summarize: (margin) =>
      margin.kind === "exact" ? "Only the exact number counts" : `Numbers within ${describeMargin(margin)} are accepted`,
  },
  getNotes: (rule, penalty, text) => {
    const margin = getMargin(rule);
    // Kept together and left to right, so that the sign stays before the number in Urdu too.
    return [margin.kind === "exact" ? text.exactNumber : text.withinMargin.replace("{margin}", `\u2066${describeMargin(margin)}\u2069`)];
  },
  paper: "number",

  /** Its only option is its unit. */
  hidesOptions: true,
  toReadable: (answer, [unit]) => {
    const number = String(answer ?? "").trim();
    return number && unit ? `${number} ${unit}` : number;
  },
};
