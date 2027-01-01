import type { PaperBody } from "../../modules/assessments/question-types/types.js";
import { printStudentInfo, versionLabel } from "./header.js";
import { optionLetter } from "./matching-columns.js";
import type { PaperContext } from "./text-context.js";
import type { PhysicalPaperOptions } from "./types.js";
import type { PrintedSection } from "./versions.js";

const RADIUS = 7.5;
const STEP = 21;
const ROW_HEIGHT = 22;
const NUMBER_WIDTH = 30;
const BUBBLE_BODIES: readonly PaperBody[] = ["choices", "checkboxes", "true_false"];

/**
 * Adds a page with a row of circles for each question with choices.
 * `filled` makes the teacher's copy, with the correct circles filled in.
 */
export function renderAnswerSheet(
  ctx: PaperContext,
  sections: PrintedSection[],
  options: PhysicalPaperOptions,
  { filled = false } = {}
): void {
  const { doc, flow, isRTL, lbl, sizes, digits, setFont, print } = ctx;
  const questions = sections
    .flatMap((section) => section.questions)
    .filter(({ body, options: choices }) => body !== undefined && BUBBLE_BODIES.includes(body) && choices.length > 0);
  if (questions.length === 0) return;

  // On a two-sided printer the sheet must not share its paper with the questions.
  if (!filled && doc.bufferedPageRange().count % 2 === 1) doc.addPage();
  doc.addPage();
  doc.y = doc.page.margins.top;
  flow.startColumns({});
  const version = versionLabel(ctx, options.versionCount, options.version);
  print([lbl.answerSheetTitle, filled ? lbl.answerKeyTitle : null, version].filter(Boolean).join(" — "), {
    size: sizes.header,
    bold: true,
    align: "center",
  });
  print(options.subjectName, { align: "center" });
  if (!filled) {
    printStudentInfo(ctx);
    doc.y += 4;
    print(lbl.answerSheetHint);
    const several = questions.filter(({ body }) => body === "checkboxes").map(({ number }) => digits(number));
    if (several.length > 0) print(lbl.answerSheetSeveral.replace("{numbers}", several.join(isRTL ? "، " : ", ")));
  }
  doc.y += 8;

  const mostChoices = Math.max(...questions.map((question) => question.options.length));
  const gap = 24;
  const rowWidth = NUMBER_WIDTH + mostChoices * STEP;
  const columns = Math.max(1, Math.floor((flow.width + gap) / (rowWidth + gap)));
  flow.startColumns({ columns, gap, rtl: isRTL });

  for (const question of questions) {
    flow.ensure(ROW_HEIGHT);
    const y = doc.y;
    const centerY = y + ROW_HEIGHT / 2;
    const start = isRTL ? flow.left + flow.width : flow.left;
    const direction = isRTL ? -1 : 1;

    const drawCentered = (text: string, x: number) => {
      const height = doc.currentLineHeight();
      doc.text(text, x - doc.widthOfString(text) / 2, centerY - height / 2, { lineBreak: false });
    };
    setFont(10, true);
    drawCentered(`${digits(question.number)}`, start + (direction * NUMBER_WIDTH) / 2);
    setFont(8);
    question.options.forEach((_, index) => {
      const x = start + direction * (NUMBER_WIDTH + STEP * (index + 0.5));
      const isAnswer = filled && question.correctIndexes?.includes(index);
      doc.save().lineWidth(0.8).circle(x, centerY, RADIUS);
      if (isAnswer) doc.fillAndStroke("#000000", "#000000");
      else doc.stroke();
      doc.restore();
      if (isAnswer) doc.fillColor("#ffffff");
      drawCentered(optionLetter(lbl, index), x);
      doc.fillColor("#000000");
    });
    doc.y = y + ROW_HEIGHT;
  }
}
