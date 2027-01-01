import { ColumnBreak, LeaderType, Paragraph, Tab, TabStopType, TextRun, type FileChild } from "docx";
import { answerKeyTitle, formatAnswerDisplay } from "../pdf/answer-key.js";
import { optionLetter, type PrintedMatchingColumns } from "../pdf/matching-columns.js";
import { BOX_OF_BODY, getOptionsPerRow, getSortingLines } from "../pdf/question-body.js";
import {
  attemptText,
  getLineCount,
  listedText,
  marksText,
  numberLineText,
  questionHint,
  questionLabel,
  sectionHeading,
  sectionHint,
} from "../pdf/questions.js";
import type { PhysicalPaperOptions } from "../pdf/types.js";
import type { PrintedQuestion, PrintedSection } from "../pdf/versions.js";
import { LINE_BELOW } from "./word-header.js";
import { twips, type WordContext } from "./word-context.js";

const INDENT = 12;
/** Keeps a paragraph on the page of the one after it. */
const KEEP = { keepNext: true, keepLines: true } as const;

/** Word measures text only when it opens the file, so the width of a choice is judged by its length. */
const estimateWidth = (text: string, size: number) => text.length * size * 0.58 + 14;

/** Before each choice: a box to tick, or a line for a number. */
const BEFORE_CHOICE = { tick: "☐ ", number: "_____ " } as const;

function buildOptions(ctx: WordContext, options: string[], box?: keyof typeof BEFORE_CHOICE): Paragraph[] {
  const { lbl, sizes, columnWidth, runs, text } = ctx;
  const size = sizes.option;
  const labels = options.map((option, index) => `${box ? BEFORE_CHOICE[box] : ""}${optionLetter(lbl, index)}. ${option}`);
  const width = columnWidth - INDENT;
  const widest = Math.max(...labels.map((label) => estimateWidth(label, size)));
  const perRow = box === "number" ? 1 : getOptionsPerRow(options, widest, width);
  const indent = { start: twips(INDENT) };
  if (perRow === 1) return labels.flatMap((label) => text(label, { size, paragraph: { ...KEEP, indent } }));

  const tabStops = Array.from({ length: perRow - 1 }, (_, index) => ({
    type: TabStopType.LEFT,
    position: twips(INDENT + ((index + 1) * width) / perRow),
  }));
  const rows: Paragraph[] = [];
  for (let start = 0; start < labels.length; start += perRow) {
    const children = labels
      .slice(start, start + perRow)
      .flatMap((label, index) => [
        ...(index > 0 ? [new TextRun({ children: [new Tab()] })] : []),
        ...runs(ctx.clean(label), { size }),
      ]);
    rows.push(ctx.line(children, { paragraph: { ...KEEP, indent, tabStops } }));
  }
  return rows;
}

function buildMatching(ctx: WordContext, { leftItems, rightItems }: PrintedMatchingColumns): FileChild {
  const { lbl, digits, sizes, columnWidth } = ctx;
  const cell = (content: string | undefined, bold = false) =>
    content ? ctx.text(content, { size: sizes.option, bold, after: 2, paragraph: KEEP }) : [];
  const rows = Array.from({ length: Math.max(leftItems.length, rightItems.length) }, (_, index) => {
    const left = leftItems[index];
    const right = rightItems[index];
    return [cell(left && `${digits(index + 1)}. ${left}`), cell(right && `${optionLetter(lbl, index)}. ${right}`)];
  });
  return ctx.table([[cell(lbl.columnA, true), cell(lbl.columnB, true)], ...rows], [columnWidth * 0.4, columnWidth * 0.6]);
}

/** An empty table with a column for each group. */
function buildSortingTable(ctx: WordContext, items: string[], groups: string[]): FileChild {
  const room = () => Array.from({ length: getSortingLines(items.length, groups.length) }, () => ctx.line([]));
  return ctx.table(
    [groups.map((group) => ctx.text(group, { size: ctx.sizes.option, bold: true, align: "center", paragraph: KEEP })), groups.map(room)],
    groups.map(() => ctx.columnWidth / groups.length),
    { bordered: true }
  );
}

/** Dotted lines that stay in place when the teacher adds or removes some. */
function buildWritingLines(ctx: WordContext, count: number): Paragraph[] {
  const tabStops = [{ type: TabStopType.RIGHT, position: twips(ctx.columnWidth), leader: LeaderType.DOT }];
  const line = twips(Math.max(20, ctx.sizes.body * 1.9));
  return Array.from({ length: count }, (_, index) =>
    ctx.line([new TextRun({ children: [new Tab()] })], {
      paragraph: { tabStops, spacing: { line, lineRule: "exact" }, keepNext: index < count - 1 },
    })
  );
}

function buildQuestion(ctx: WordContext, section: PrintedSection, question: PrintedQuestion, options: PhysicalPaperOptions): FileChild[] {
  const { showMarksPerQuestion = true, shortAnswerLines = "marks" } = options;
  const marks = showMarksPerQuestion ? ` ${marksText(ctx, question.marks)}` : "";
  const lineCount = question.body === "lines" ? getLineCount(shortAnswerLines, question) : 0;
  const small = { size: ctx.sizes.option, paragraph: KEEP };
  const notes = [questionHint(ctx, section, question), listedText(ctx, question)].filter(Boolean);
  const body: FileChild[] = [
    ...notes.flatMap((note) => ctx.text(note, small)),
    ...(question.matching ? [buildMatching(ctx, question.matching)] : []),
    ...(question.sorting ? [buildSortingTable(ctx, question.sorting.items, question.sorting.groups)] : []),
    ...(question.body === "number" ? ctx.text(numberLineText(ctx, question), small) : []),
    ...(question.options.length > 0 ? buildOptions(ctx, question.options, question.body && BOX_OF_BODY[question.body]) : []),
    ...buildWritingLines(ctx, lineCount),
  ];
  return [
    ...ctx.text(`${questionLabel(ctx, question.number)} ${question.text}${marks}`, {
      bold: true,
      paragraph: { keepLines: true, keepNext: body.length > 0 },
    }),
    ...body,
    // Ends what is kept together, and leaves room before the next question.
    ctx.line([], { paragraph: { spacing: { line: twips(9), lineRule: "exact" } } }),
  ];
}

function buildHeading(ctx: WordContext, section: PrintedSection, index: number, start: PhysicalPaperOptions["sectionStart"]): Paragraph[] {
  const isLater = index > 0;
  const attempt = attemptText(ctx, section);
  return [
    ...(isLater && start === "column" && ctx.columns > 1 ? [ctx.line([new ColumnBreak()])] : []),
    ...ctx.text(sectionHeading(ctx, section, index), {
      size: ctx.sizes.body + 2,
      bold: true,
      after: 6,
      paragraph: { ...KEEP, border: LINE_BELOW, pageBreakBefore: isLater && start === "page" },
    }),
    ...(attempt ? ctx.text(attempt, { after: 4, paragraph: KEEP }) : []),
  ];
}

/** Unlike a question it may go on in the next column or page. */
const buildPassage = (ctx: WordContext, { passage }: PrintedSection): Paragraph[] =>
  passage
    ? [
        ...(passage.title ? ctx.text(passage.title, { bold: true, align: "center", after: 3, paragraph: KEEP }) : []),
        ...passage.text.split("\n").filter((line) => line.trim()).flatMap((paragraph) => ctx.text(paragraph, { after: 4 })),
        ctx.line([], { paragraph: { spacing: { line: twips(8), lineRule: "exact" } } }),
      ]
    : [];

export const buildWordQuestions = (ctx: WordContext, sections: PrintedSection[], options: PhysicalPaperOptions): FileChild[] =>
  sections.flatMap((section, index) => [
    ...buildHeading(ctx, section, index, options.sectionStart),
    ...(sectionHint(ctx, section) ? ctx.text(sectionHint(ctx, section), { after: 4, paragraph: KEEP }) : []),
    ...buildPassage(ctx, section),
    ...section.questions.flatMap((question) => buildQuestion(ctx, section, question, options)),
  ]);

/** The answers to one version, on a page of their own. */
export function buildWordAnswerKey(ctx: WordContext, sections: PrintedSection[], options: PhysicalPaperOptions): FileChild[] {
  return [
    ...ctx.text(answerKeyTitle(ctx, options), {
      size: ctx.sizes.header,
      bold: true,
      align: "center",
      after: 10,
      paragraph: { border: LINE_BELOW, pageBreakBefore: (options.version ?? 0) > 0 },
    }),
    ...sections.flatMap((section, index) => [
      ...buildHeading(ctx, section, index, "continue"),
      ...section.questions.flatMap(({ number, answer, marks }) => {
        // Word turns the arrows round by itself in a text that is read from the right.
        const shown = answer ? formatAnswerDisplay(answer, false) : "—";
        return ctx.text(`${questionLabel(ctx, number)} ${shown} ${marksText(ctx, marks)}`, { after: 3 });
      }),
      ctx.line([]),
    ]),
  ];
}
