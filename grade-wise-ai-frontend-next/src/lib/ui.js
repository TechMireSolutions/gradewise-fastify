/**
 * Design-system Tailwind class compositions.
 * Use these constants or matching UI primitives — no custom CSS classes.
 */

/**
 * Corner radius by size of the thing it is on:
 * cards and dialogs 12px, controls and panels 8px, badges 6px, avatars round.
 */
export const shape = {
  container: "rounded-xl",
  card: "rounded-xl",
  modal: "rounded-xl",
  control: "rounded-lg",
  button: "rounded-lg",
  input: "rounded-lg",
  panel: "rounded-lg",
  chip: "rounded-lg",
  badge: "rounded-md",
  pill: "rounded-md",
  avatar: "rounded-full",
};

/**
 * Status colors, at least 4.5:1 in both themes. Green, amber and red only ever
 * mean a result, a warning or a problem. Everything else is ink or neutral.
 */
export const statusTone = {
  success:
    "border-emerald-600/20 bg-emerald-600/10 text-emerald-800 dark:text-emerald-300",
  warning:
    "border-amber-600/25 bg-amber-600/10 text-amber-800 dark:text-amber-300",
  danger:
    "border-red-600/20 bg-red-600/10 text-red-700 dark:text-red-300",
  info: "border-primary/20 bg-primary/8 text-primary",
  neutral: "border-border bg-btn-secondary text-secondary-foreground",
};

// Inputs use 16px text on phones (prevents iOS zoom-on-focus) and 14px from `sm` up.
const fieldBase =
  "min-h-11 w-full rounded-lg border border-border-strong bg-input text-base text-foreground transition-[border-color,box-shadow] duration-150 placeholder:text-subtle-foreground hover:border-muted-foreground focus:border-primary focus:outline-hidden focus:ring-2 focus:ring-primary/25 sm:text-sm disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Questions, choices and answers of an exam. Urdu ones are written in Nastaliq, which is tall and
 * needs room between lines. Needs `lang` on the text or around it; other languages do not change.
 */
export const examText = "urdu:font-urdu urdu:leading-[2.3]";

/** `examText` for text of 14px or less, which is too small to read in Nastaliq. */
export const examTextSmall = `${examText} urdu:text-base`;

/**
 * `examText` for one-line text boxes. They cut off what reaches outside their line, as the tops
 * of "ک" and "گ" do, so the line is taller and starts a little further in.
 */
export const examInput = "urdu:font-urdu urdu:py-0 urdu:leading-[2.8] urdu:indent-[0.5em]";
export const examInputSmall = `${examInput} urdu:text-base`;

export const page =
  "relative min-h-dvh bg-background text-foreground";

export const pageInner =
  "relative mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8";

export const pageInnerNarrow =
  "relative mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8";

export const card =
  "rounded-xl border border-border bg-card text-foreground";

export const cardHeader =
  "rounded-t-xl border-b border-border bg-card-header px-4 py-4 text-foreground sm:px-6";

const btnBase =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg no-underline transition-[color,background-color,border-color,opacity,transform] duration-150 active:scale-[0.98] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-hidden focus-visible:ring-2";

const btnRing = "focus-visible:ring-primary";

const btnVariants = {
  primary: `bg-primary font-medium text-primary-foreground hover:bg-primary-hover ${btnRing}`,
  secondary: `border border-border-strong bg-card font-medium text-secondary-foreground hover:bg-btn-secondary hover:text-foreground ${btnRing}`,
  google: `w-full border border-border-strong bg-card font-medium text-secondary-foreground hover:bg-btn-secondary hover:text-foreground ${btnRing}`,
  success:
    "bg-emerald-700 font-medium text-white hover:bg-emerald-800 focus-visible:ring-emerald-600 dark:focus-visible:ring-emerald-400",
  danger:
    "border border-red-600/25 bg-card font-medium text-red-700 hover:bg-red-600/10 focus-visible:ring-red-600 dark:text-red-300 dark:focus-visible:ring-red-400",
  /** For the button that carries out a deletion, inside its confirmation. */
  dangerSolid:
    "bg-red-700 font-medium text-white hover:bg-red-800 focus-visible:ring-red-600 dark:focus-visible:ring-red-400",
};

const btnOfSize = (size) =>
  Object.fromEntries(Object.entries(btnVariants).map(([name, look]) => [name, `${btnBase} ${size} ${look}`]));

/**
 * Buttons and links that look like buttons. Choose a size here: padding or text
 * size added next to these classes may not apply, because `cn` only joins names.
 */
export const btn = btnOfSize("px-5 py-3 text-sm");
export const btnSm = btnOfSize("px-3.5 py-2 text-xs");
export const btnLg = btnOfSize("px-8 py-4 text-base");

export const input = `${fieldBase} px-4 py-3 ps-11`;
export const inputPlain = `${fieldBase} px-4 py-3`;

export const inputError =
  "border-red-500/55 focus:border-red-500 focus:ring-red-500/15";

export const label =
  "mb-1.5 block text-sm font-medium text-secondary-foreground";

export const nav =
  "sticky top-0 z-50 border-b border-border bg-nav";

export const eyebrow =
  "mb-1 text-sm text-muted-foreground";

/**
 * The red margin line of an exam answer sheet. It marks page titles and the question on screen in an
 * exam. The home page draws a whole sheet with it. Do not use the color for errors or buttons.
 */
export const marginLine = "border-s-2 border-margin ps-4 sm:ps-5";

/** A mark that a student got, written as a teacher would: in red pen. Add a size. Never for other figures. */
export const redPen = "font-display font-medium text-margin tabular-nums";

export const pageTitle =
  "font-display text-[clamp(1.75rem,4vw,2.25rem)] font-medium leading-tight text-foreground text-balance";

export const heroTitle =
  "font-display text-[clamp(2.25rem,5vw,4rem)] font-medium leading-[1.08] tracking-[-0.02em] text-foreground text-balance";

export const pageDesc =
  "max-w-xl text-[0.9375rem] leading-relaxed text-muted-foreground text-pretty";

export const iconBadge =
  "flex shrink-0 items-center justify-center rounded-lg border border-border bg-btn-secondary p-2 text-primary";

export const accentPanel =
  "rounded-lg border border-border bg-btn-secondary p-4";

export const tableHead = "bg-card-header [&_th]:border-b [&_th]:border-border";

const tableHeadText =
  "text-xs font-medium text-muted-foreground";

/** Column headings for a full-size table. `tableHeadCellEnd` is for the actions column. */
export const tableHeadCell = `px-6 py-3.5 text-start ${tableHeadText}`;
export const tableHeadCellEnd = `px-6 py-3.5 text-end ${tableHeadText}`;

export const tableRowHover =
  "transition-colors duration-150 hover:bg-btn-secondary";

export const skipLink =
  "sr-only focus:not-sr-only focus:fixed focus:top-4 focus:start-4 focus:z-[100] rounded-lg bg-foreground px-4 py-3 text-sm font-semibold text-background no-underline focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** A link inside running text. */
export const link = "font-medium text-primary underline underline-offset-2";

export const focusRing =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background";

/** `focusRing` for what fills a clipped box to its edges, where a ring outside would be cut off. */
export const focusRingInset =
  "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary";

/** A choice of a question: a whole row to press. Add `choiceOn` or `choiceOff`, and `ChoiceMark` before its text. */
export const choice =
  "flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-lg border px-3 py-2.5 text-start text-base transition-[color,background-color,border-color] duration-150 sm:px-4";
export const choiceOn = "border-primary bg-primary/8 font-medium text-foreground ring-1 ring-primary";
export const choiceOff = "border-border-strong bg-card text-foreground hover:border-primary hover:bg-btn-secondary";

/** A link that leads from a section to the page with all of it. */
export const sectionLink = `inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-primary hover:underline underline-offset-2 ${focusRing}`;

export const panel =
  "rounded-lg border border-border bg-card p-4 sm:p-5";

export const select = `${fieldBase} cursor-pointer appearance-none px-4 py-3`;

export const textarea = `${fieldBase} resize-y px-4 py-3`;

export const examBar =
  "sticky top-0 z-50 border-b border-border bg-nav";

export const chip =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-secondary-foreground transition-[color,background-color,border-color,transform] duration-150 hover:border-border-strong hover:bg-btn-secondary hover:text-foreground active:scale-[0.98] motion-reduce:active:scale-100 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50";

export const chipTone =
  {
  danger:
    "border-red-600/20 text-red-700 hover:border-red-600/30 hover:bg-red-600/10 hover:text-red-700 dark:text-red-300 dark:hover:text-red-300",
};

export const fab =
  "fixed bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] end-4 lg:bottom-8 lg:end-8 z-40 flex size-12 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background";

export const dividerLine = "border-t border-border";

export const dividerLabel =
  "relative flex justify-center text-xs text-muted-foreground";
