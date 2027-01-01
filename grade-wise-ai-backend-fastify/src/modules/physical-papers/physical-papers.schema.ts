import { z } from "zod";
import { questionTypeEnum } from "../../db/schema.js";
import { PassagePositionSchema, SavedPassagesSchema } from "../assessments/passages.schema.js";
import { IdParamSchema } from "../../schemas/common.js";
import { MAX_PAPER_QUESTIONS, MAX_WORD_LIMIT } from "../assessments/assessments.schema.js";

const MAX_SETTINGS_LENGTH = 20_000;
const Items = z.array(z.string().max(2000)).max(50).optional();

/** Looser than the print request: a paper is saved while it is still being written. */
const SavedQuestionSchema = z.object({
  questionText: z.string().max(10_000),
  questionType: z.enum(questionTypeEnum.enumValues),
  marks: z.coerce.number().min(0).max(1000),
  /** The question block it was written for: "Replace with AI" follows that block. */
  blockId: z.number().int().positive().optional(),
  options: Items,
  leftItems: Items,
  rightItems: Items,
  extraItems: Items,
  correctAnswer: z.string().max(20_000).optional(),
  wordLimit: z.number().int().min(1).max(MAX_WORD_LIMIT).optional(),
  passage: PassagePositionSchema.transform((place) => place ?? undefined),
});

export const SavePaperSchema = z.object({
  title: z.string().trim().min(1).max(200),
  language: z.enum(["en", "ur", "ar", "fa", "all"]),
  settings: z
    .record(z.string(), z.unknown())
    // The school's logo stays in the browser of the person who chose it.
    .transform(({ logo: _logo, ...settings }) => settings)
    .refine((settings) => JSON.stringify(settings).length <= MAX_SETTINGS_LENGTH, "The settings are too large."),
  questions: z.array(SavedQuestionSchema).min(1).max(MAX_PAPER_QUESTIONS),
  passages: SavedPassagesSchema.default([]),
});

export const UpdatePaperSchema = SavePaperSchema.extend({
  /** The revision that was changed. A newer one on the server wins. */
  revision: z.number().int().min(1),
});

export const PaperParamSchema = IdParamSchema.extend({
  paperId: z.coerce.number().int().positive(),
});

export type SavePaperInput = z.infer<typeof SavePaperSchema>;
export type UpdatePaperInput = z.infer<typeof UpdatePaperSchema>;
