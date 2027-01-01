import { drawLine } from "./layout.js";
import { NO_BREAK } from "./rtl-text.js";
import { BOX_OF_BODY, renderMatching, renderOptions, renderSortingTable, renderWritingLines } from "./question-body.js";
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

/** What stands under a question in one line: its words or items, or how long the answer may be. */
export function listedText({ lbl, isRTL, digits }: Wording, { wordBank, sorting, wordLimit }: PrintedQuestion): string {
  const list = (label: string, words: string[]) => `${label}: ${words.join(isRTL ? "، " : ", ")}`;
  if (wordLimit) return lbl.upToWords.replace("{count}", digits(wordLimit));
  if (wordBank) return list(lbl.wordBank, wordBank);
  return sorting ? list(lbl.itemsToSort, sorting.items) : "";
}

const typeHint = ({ lbl, digits }: Wording, type = ""): string => (lbl.sectionHints[type] ?? "").replace("1", String(digits(1)));

/** What to do in the section, or nothing when its questions say it themselves. */
export function sectionHint(wording: Wording, { questions, passage }: PrintedSection): string {
  const { lbl, digits } = wording;
  const [first, last] = [questions[0], questions.at(-1)];
  if (!passage) return typeHint(wording, first?.type);
  return (questions.length > 1 ? lbl.passageHint : lbl.passageHintOne)
    .replace("{from}", String(digits(first?.number ?? 1)))
    .replace("{to}", String(digits(last?.number ?? 1)));
}

/** What to do in a question whose section has other types too. */
export const questionHint = (wording: Wording, section: PrintedSection, question: PrintedQuestion): string =>
  section.passage ? typeHint(wording, question.type) : "";

/** The line to write a number on, with its unit. */
export const numberLineText = ({ lbl }: Wording, { unit }: PrintedQuestion): string =>
  [lbl.answer, "_".repeat(20), unit].filter(Boolean).join(" ");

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

const WORDS_PER_LINE = 10;
/** About a page. Whoever needs more writes on extra sheets. */
const MAX_LONG_ANSWER_LINES = 28;

/**
 * How many lines to leave for an answer. The setting is for short answers, but 0 means that students
 * write on other paper, so it counts for long answers too.
 */
export function getLineCount(setting: number | "marks", { marks, wordLimit }: Pick<PrintedQuestion, "marks" | "wordLimit">): number {
  if (setting === 0) return 0;
  if (wordLimit) return Math.min(MAX_LONG_ANSWER_LINES, Math.ceil(wordLimit / WORDS_PER_LINE));
  return setting === "marks" ? Math.min(15, Math.max(2, Math.ceil(marks))) : setting;
}

function drawQuestion(ctx: PaperContext, section: PrintedSection, question: PrintedQuestion, options: PhysicalPaperOptions): void {
  const { doc, print } = ctx;
  const { showMarksPerQuestion = true, shortAnswerLines = "marks" } = options;
  const marks = showMarksPerQuestion ? ` ${marksText(ctx, question.marks)}` : "";
  print(`${questionLabel(ctx, question.number)} ${question.text}${marks}`, { bold: true });

  for (const line of [questionHint(ctx, section, question), listedText(ctx, question)]) {
    if (line) print(line, { size: ctx.sizes.option });
  }
  if (question.matching) renderMatching(ctx, question.matching);
  else if (question.sorting) renderSortingTable(ctx, question.sorting.items, question.sorting.groups);
  else if (question.body === "number") print(numberLineText(ctx, question), { size: ctx.sizes.option });
  else if (question.options.length > 0) renderOptions(ctx, question.options, question.body && BOX_OF_BODY[question.body]);
  else if (question.body === "lines") renderWritingLines(ctx, getLineCount(shortAnswerLines, question));
  doc.y += 9;
}

/** Lines of a passage that stand under its heading, so that it does not begin with one line at the foot of a page. */
const FIRST_PASSAGE_LINES = 4;

/** The heading and the passage. A long passage goes on in the next column or page, line by line. */
function drawPassage(ctx: PaperContext, measure: Measure, section: PrintedSection, index: number): void {
  const { passage } = section;
  if (!passage) return;
  const drawTop = (target: PaperContext) => {
    drawSectionHeading(target, section, index);
    target.print(sectionHint(target, section));
    target.doc.y += 5;
    if (passage.title) target.print(passage.title, { bold: true, align: "center" });
  };
  const drawText = (target: PaperContext) => {
    for (const paragraph of passage.text.split("\n").filter((line) => line.trim())) {
      target.print(paragraph);
      target.doc.y += 3;
    }
  };
  const top = measure((target) => {
    drawTop(target);
    target.space(FIRST_PASSAGE_LINES);
  });
  ctx.flow.ensure(Math.min(top, measure((target) => { drawTop(target); drawText(target); })));
  drawTop(ctx);
  drawText(ctx);
  ctx.doc.y += 8;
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

    drawPassage(ctx, measure, section, sectionIndex);
    section.questions.forEach((question, index) => {
      // A heading is placed together with its first question, so it never stands alone.
      const draw = (target: PaperContext) => {
        if (index === 0 && !section.passage) {
          drawSectionHeading(target, section, sectionIndex);
          const hint = sectionHint(target, section);
          if (hint) target.print(hint);
          if (hint) target.doc.y += 4;
        }
        drawQuestion(target, section, question, options);
      };
      flow.ensure(measure(draw) - 9);
      draw(ctx);
    });
    doc.y += 6;
  });
  flow.finishPage();
}
