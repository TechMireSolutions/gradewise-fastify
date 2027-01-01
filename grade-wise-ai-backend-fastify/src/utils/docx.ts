import { Document, Footer, Packer, PageNumber, SectionType, TextRun, type ISectionOptions } from "docx";
import { buildWordHeader } from "./docx/word-header.js";
import { buildWordAnswerKey, buildWordQuestions } from "./docx/word-questions.js";
import { createWordContext, twips, type WordContext } from "./docx/word-context.js";
import { versionLabel } from "./pdf/header.js";
import { COLUMN_GAP } from "./pdf/layout.js";
import type { PhysicalPaperOptions } from "./pdf/types.js";
import { buildPaperVersion } from "./pdf/versions.js";

interface WordFile {
  file: Buffer;
  /** Formula code that is left as it was typed. */
  unprintable: string[];
}

/** "Page 1 of 3 — Version B". Word fills in the numbers. */
function buildFooter(ctx: WordContext, version: string | null): Footer {
  const size = 8;
  const field = (value: (typeof PageNumber)[keyof typeof PageNumber]) => new TextRun({ children: [value], size: size * 2 });
  return new Footer({
    children: [
      ctx.line(
        [
          ...ctx.runs(`${ctx.lbl.pageLabel} `, { size }),
          field(PageNumber.CURRENT),
          ...ctx.runs(` ${ctx.lbl.ofLabel} `, { size }),
          field(PageNumber.TOTAL_PAGES),
          ...(version ? ctx.runs(` — ${version}`, { size }) : []),
        ],
        { align: "center" }
      ),
    ],
  });
}

async function write(ctx: WordContext, options: PhysicalPaperOptions, sections: ISectionOptions[]): Promise<WordFile> {
  const document = new Document({ title: options.subjectName, creator: options.teacherName, sections });
  return { file: await Packer.toBuffer(document), unprintable: [...ctx.problems] };
}

/** One version of the paper as a Word file, without any answers. It has no answer sheet and no watermark. */
export function generatePaperDocx(options: PhysicalPaperOptions): Promise<WordFile> {
  const ctx = createWordContext(options);
  const sections = buildPaperVersion(options.questions, options.version ?? 0, ctx.lbl, options.sectionAttempts, options.passages);
  const footers = { default: buildFooter(ctx, versionLabel(ctx, options.versionCount, options.version)) };
  const properties = { page: ctx.page, bidirectional: ctx.isRTL };
  return write(ctx, options, [
    { properties, footers, children: buildWordHeader(ctx, sections, options) },
    {
      properties: {
        ...properties,
        type: SectionType.CONTINUOUS,
        column: { count: ctx.columns, space: twips(COLUMN_GAP), separate: ctx.columns > 1 },
      },
      footers,
      children: buildWordQuestions(ctx, sections, options),
    },
  ]);
}

/** The answers to every version as a Word file. */
export function generateAnswerKeyDocx(options: PhysicalPaperOptions): Promise<WordFile> {
  const ctx = createWordContext(options, 1);
  const children = Array.from({ length: options.versionCount ?? 1 }, (_, version) =>
    buildWordAnswerKey(ctx, buildPaperVersion(options.questions, version, ctx.lbl, options.sectionAttempts, options.passages), { ...options, version })
  ).flat();
  return write(ctx, options, [
    { properties: { page: ctx.page, bidirectional: ctx.isRTL }, footers: { default: buildFooter(ctx, null) }, children },
  ]);
}
