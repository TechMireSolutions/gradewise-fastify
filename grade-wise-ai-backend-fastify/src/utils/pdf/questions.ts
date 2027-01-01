import { drawLine } from "./layout.js";
import { NO_BREAK } from "./rtl-text.js";
import { renderMatching, renderOptions, renderWritingLines } from "./question-body.js";
import type { PaperContext, Wording } from "./text-context.js";
import type { PhysicalPaperOptions } from "./types.js";
import type { PrintedQuestion, PrintedSection } from "./versions.js";

/** Runs a drawing function without printing it, and returns the height it needs. */
export type Measure = (draw: (ctx: PaperContext) => void) => number;

export function marksText({ lbl, digits }: Wording, marks: number): string {
  return `(${digits(marks)}${NO_BREAK}${marks === 1 ? lbl.mark : lbl.marks})`;
}

export function sectionHeading(wording: Wording, section: PrintedSection, index: number): string {
  const { lbl } = wording;
  const letter = lbl.sectionLetters[index] ?? String(index + 1);
  return `${lbl.sectionPrefix} ${letter}: ${section.title} ${marksText(wording, section.marks)}`;
}

/** "Attempt any 3 of 5 questions.", or nothing when all are to be answered. */
export const attemptText = ({ lbl, digits }: Wording, { attempt, questions }: PrintedSection): string =>
  attempt ? lbl.attemptAny.replace("{count}", digits(attempt)).replace("{total}", digits(questions.length)) : "";

export const wordBankText = ({ lbl, isRTL }: Wording, words: string[]): string =>
  `${lbl.wordBank}: ${words.join(isRTL ? "، " : ", ")}`;

export const questionLabel = ({ isRTL, lbl, digits }: Wording, number: number): string =>
  isRTL ? `${lbl.question} ${digits(number)}:` : `Q${number}.`;

export function drawSectionHeading(ctx: PaperContext, section: PrintedSection, index: number): void {
  const { doc, flow, sizes, print } = ctx;
  print(sectionHeading(ctx, section, index), { size: sizes.body + 2, bold: true });
  drawLine(doc, flow.left, flow.left + flow.width, doc.y, { lineWidth: 0.75 });
  doc.y += 7;
  if (section.attempt) {
    print(attemptText(ctx, section));
    doc.y += 4;
  }
}

/** How many lines to leave for a short answer. */
export const getLineCount = (setting: number | "marks", marks: number): number =>
  setting === "marks" ? Math.min(15, Math.max(2, Math.ceil(marks))) : setting;

function drawQuestion(ctx: PaperContext, question: PrintedQuestion, options: PhysicalPaperOptions): void {
  const { doc, print } = ctx;
  const { showMarksPerQuestion = true, shortAnswerLines = "marks" } = options;
  const marks = showMarksPerQuestion ? ` ${marksText(ctx, question.marks)}` : "";
  print(`${questionLabel(ctx, question.number)} ${question.text}${marks}`, { bold: true });

  if (question.wordBank) print(wordBankText(ctx, question.wordBank), { size: ctx.sizes.option });
  if (question.matching) renderMatching(ctx, question.matching);
  else if (question.options.length > 0) renderOptions(ctx, question.options);
  else if (question.body === "lines") renderWritingLines(ctx, getLineCount(shortAnswerLines, question.marks));
  doc.y += 9;
}

/** Prints every section. A question moves whole to the next column or page when it does not fit. */
export function renderQuestionSections(
  ctx: PaperContext,
  measure: Measure,
  sections: PrintedSection[],
  options: PhysicalPaperOptions
): void {
  const { doc, flow } = ctx;
  sections.forEach((section, sectionIndex) => {
    if (sectionIndex > 0) flow.startSection(options.sectionStart ?? "continue");

    section.questions.forEach((question, index) => {
      // A heading is placed together with its first question, so it never stands alone.
      const draw = (target: PaperContext) => {
        if (index === 0) drawSectionHeading(target, section, sectionIndex);
        drawQuestion(target, question, options);
      };
      flow.ensure(measure(draw) - 9);
      draw(ctx);
    });
    doc.y += 6;
  });
  flow.finishPage();
}
