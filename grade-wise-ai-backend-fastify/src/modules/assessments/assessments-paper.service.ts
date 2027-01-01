import type { PassageText } from "../../db/schema.js";
import { errorMessage, AppError } from "../../utils/errors.js";
import type { PhysicalPaperInput } from "./assessments.schema.js";
import {
  generateAnswerKeyPdf,
  generatePhysicalPaperPdf,
  validateAndProcessPdf,
  type PaperQuestion,
  type PhysicalPaperOptions,
} from "../../utils/pdf.js";
import { generateAnswerKeyDocx, generatePaperDocx } from "../../utils/docx.js";
import { decodeLogo } from "../../utils/pdf/logo.js";
import { PassThrough } from "stream";
import { loadAssessmentForWriting, requireQuestionBlocks } from "./assessments-common.js";
import { extractMatchingFromOptions, alignMatchingColumns } from "./matching-pairs.js";
import { findQuestionType } from "./question-types/index.js";
import { rawExtraItems, rawLeftItems, rawRightItems, rawCorrectAnswer, rawQuestionText } from "./raw-question.js";
import { generatePreviewQuestionsWithCoverage } from "./assessments-preview.service.js";

// ─── Physical paper ───────────────────────────────────────────────────────────

const toStringList = (value: unknown): string[] | undefined =>
  Array.isArray(value) ? value.map(String) : undefined;

export async function generatePhysicalPaperService(
  assessmentId: number,
  options: PhysicalPaperInput,
  userId?: number,
  role?: string
): Promise<{ file: Buffer; pageWarning?: string; unprintable: string[] }> {
  const assessment = await loadAssessmentForWriting(assessmentId, userId ?? -1, role ?? "instructor");

  const blocks = await requireQuestionBlocks(assessmentId);

  // If questions are provided directly (e.g. from customized editor), use them;
  // otherwise generate preview questions from AI
  let questionsToUse: Array<Record<string, unknown>> = [];
  let passages: PassageText[] = options.passages;
  let pageWarning: string | undefined;

  if (Array.isArray(options.questions) && options.questions.length > 0) {
    questionsToUse = options.questions as Array<Record<string, unknown>>;
  } else {
    try {
      const generated = await generatePreviewQuestionsWithCoverage(assessment, options.language);
      questionsToUse = (generated.questions || []) as Array<Record<string, unknown>>;
      pageWarning = generated.pageCoverage.warning;
      if (generated.unwrittenCount > 0) {
        throw new Error(`${generated.unwrittenCount} questions could not be written.`);
      }
      // None is missing when every question was written.
      passages = generated.passages.filter((passage) => passage !== null);
    } catch (genErr: unknown) {
      const errMsg = errorMessage(genErr);
      throw new AppError(
        "PREVIEW_GENERATION_FAILED",
        `Failed to generate questions via AI: ${errMsg}. You can customize or add questions manually in Edit Mode.`,
        422
      );
    }
  }

  if (questionsToUse.length === 0) {
    throw new AppError(
      "NO_QUESTIONS_AVAILABLE",
      `No questions were generated for language "${options.language}". You can customize or add questions manually in Edit Mode.`,
      422
    );
  }

  const blockMarksByType = new Map<string, number>();
  for (const b of blocks) {
    if (!blockMarksByType.has(b.questionType)) {
      blockMarksByType.set(b.questionType, Number(b.positiveMarks ?? 1));
    }
  }

  const paperQuestions: PaperQuestion[] = questionsToUse.map((q, i) => {
    const qType = String(q["question_type"] ?? q["questionType"] ?? "multiple_choice");
    const rawOpts = q["options"];
    let parsedOptions: string[] | undefined;
    if (Array.isArray(rawOpts)) {
      parsedOptions = rawOpts.map((o) =>
        typeof o === "string" ? o : String((o as Record<string, unknown>)?.["text"] ?? o)
      );
    } else if (typeof rawOpts === "string") {
      try {
        const parsed = JSON.parse(rawOpts);
        if (Array.isArray(parsed)) parsedOptions = parsed.map(String);
      } catch {
        parsedOptions = undefined;
      }
    }

    const body = findQuestionType(qType)?.paper;
    const hasColumns = body === "columns";
    let leftItems = toStringList(rawLeftItems(q));
    let rightItems = toStringList(rawRightItems(q));
    let extraItems = toStringList(rawExtraItems(q));

    // Items to sort are kept in the same two lists as the columns of a matching question.
    if ((hasColumns || body === "groups") && (!leftItems || !rightItems)) {
      const embedded = extractMatchingFromOptions(parsedOptions);
      if (embedded) {
        leftItems = toStringList(embedded.leftItems) ?? leftItems;
        rightItems = toStringList(embedded.rightItems) ?? rightItems;
        extraItems = toStringList(embedded.extraItems) ?? extraItems;
        parsedOptions = undefined;
      }
    }

    const rawMarks =
      q["marks"] ??
      q["positive_marks"] ??
      q["positiveMarks"] ??
      blockMarksByType.get(qType) ??
      blocks[0]?.positiveMarks ??
      1;

    const rawAnswer = rawCorrectAnswer(q);
    let correctAnswer =
      rawAnswer === undefined || rawAnswer === null
        ? undefined
        : typeof rawAnswer === "string"
          ? rawAnswer
          : JSON.stringify(rawAnswer);

    if (hasColumns && (leftItems?.length || rightItems?.length)) {
      const aligned = alignMatchingColumns(leftItems, rightItems, correctAnswer);
      leftItems = aligned.leftItems;
      rightItems = aligned.rightItems;
      correctAnswer = aligned.correctAnswer ?? correctAnswer;
      if (aligned.leftItems.length > 0 && aligned.rightItems.length > 0) {
        parsedOptions = undefined;
      }
    }

    const wordLimit = Number(q["word_limit"] ?? q["wordLimit"] ?? 0);

    return {
      questionNumber: Number(q["questionNumber"] ?? i + 1),
      questionText: String(rawQuestionText(q) ?? `Question ${i + 1}`),
      questionType: qType,
      options: parsedOptions,
      leftItems,
      rightItems,
      extraItems,
      correctAnswer,
      marks: Number(rawMarks),
      ...(wordLimit > 0 && { wordLimit }),
      passage: typeof q["passage"] === "number" ? q["passage"] : null,
    };
  });

  const { document, format, logo, questions: _requested, ...settings } = options;
  const paperOptions: PhysicalPaperOptions = {
    ...settings,
    logo: logo ? decodeLogo(logo) : undefined,
    questions: paperQuestions,
    passages,
  };

  const isKey = document === "answer_key";
  if (format === "docx") {
    const word = await (isKey ? generateAnswerKeyDocx : generatePaperDocx)(paperOptions);
    return { ...word, pageWarning };
  }

  let unprintable: string[] = [];
  const pdfBuffer: Buffer = await new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    const stream = new PassThrough();
    stream.on("data", (chunk: Buffer) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    try {
      unprintable = (isKey ? generateAnswerKeyPdf : generatePhysicalPaperPdf)(paperOptions, stream);
    } catch (err) {
      reject(err);
    }
  });

  // Automated PDF check and validation pipeline
  const validation = validateAndProcessPdf(pdfBuffer, paperOptions);
  if (!validation.isValid) {
    console.warn("[PhysicalPaper] PDF check pipeline reported formatting warnings:", validation.issues);
  }

  return { file: validation.buffer, pageWarning, unprintable };
}
