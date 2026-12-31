import { versionLabel } from "./header.js";
import { drawLine } from "./layout.js";
import { drawSectionHeading, marksText, questionLabel } from "./questions.js";
import type { PaperContext, Wording } from "./text-context.js";
import type { PhysicalPaperOptions } from "./types.js";
import type { PrintedSection } from "./versions.js";

export function formatAnswerDisplay(raw: string, isRTL: boolean): string {
  const arrow = isRTL ? "<-" : "->";
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return Object.entries(parsed as Record<string, unknown>)
        .map(([k, v]) => `${k} ${arrow} ${String(v)}`)
        .join(" | ");
    }
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (Array.isArray(item) && item.length >= 2) {
            return `${String(item[0])} ${arrow} ${String(item[1])}`;
          }
          if (item && typeof item === "object") {
            return Object.entries(item as Record<string, unknown>)
              .map(([k, v]) => `${k} ${arrow} ${String(v)}`)
              .join(", ");
          }
          return String(item);
        })
        .join(" | ");
    }
  } catch {
    // Plain text answer
  }
  return raw;
}

export const answerKeyTitle = (wording: Wording, { subjectName, versionCount, version }: PhysicalPaperOptions): string =>
  [subjectName, wording.lbl.answerKeyTitle, versionLabel(wording, versionCount, version)].filter(Boolean).join(" — ");

/** Prints the answers to one version of the paper. */
export function renderAnswerKey(
  ctx: PaperContext,
  sections: PrintedSection[],
  options: PhysicalPaperOptions
): void {
  const { doc, flow, isRTL, sizes, print } = ctx;
  print(answerKeyTitle(ctx, options), { size: sizes.header, bold: true, align: "center" });
  doc.y += 4;
  drawLine(doc, flow.left, flow.left + flow.width, doc.y, { lineWidth: 0.75 });
  doc.y += 10;

  sections.forEach((section, index) => {
    if (index > 0) doc.y += 8;
    flow.ensure(4 * doc.currentLineHeight(true));
    drawSectionHeading(ctx, section, index);
    for (const { number, answer, marks } of section.questions) {
      const shown = answer ? formatAnswerDisplay(answer, isRTL) : "—";
      print(`${questionLabel(ctx, number)} ${shown} ${marksText(ctx, marks)}`);
      doc.y += 3;
    }
  });
}

/** Numbers every page at the bottom, with the version when there are several. */
export function renderPageNumbers(ctx: PaperContext, version: string | null): void {
  const { doc, flow, lbl, digits, print } = ctx;
  const { start, count } = doc.bufferedPageRange();
  for (let page = 0; page < count; page++) {
    doc.switchToPage(start + page);
    // The footer stands inside the bottom margin, where text would start a new page.
    const margin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.y = doc.page.height - 36;
    flow.startColumns({});
    const number = `${lbl.pageLabel} ${digits(page + 1)} ${lbl.ofLabel} ${digits(count)}`;
    print([number, version].filter(Boolean).join(" — "), { size: 8, align: "center" });
    doc.page.margins.bottom = margin;
  }
}
