import { z } from "zod";
import { CRITERION_KEYS } from "../utils/markingRules.js";
import { ASSESSMENT_LIMITS as LIMITS, BLOCK_DIFFICULTIES, LONG_ANSWER_RELEASES, THINKING_LEVELS, hasTwoDecimals } from "../config/assessmentRules.js";
import { MARGIN_KINDS, getMarginError } from "../config/questionTypes/numerical.js";
import { PASSAGE_LIMITS, PASSAGE_SOURCES } from "../config/passages.js";
import { QUESTION_TYPE_NAMES, findQuestionType, getMaxSeconds, getSize } from "../config/questionTypes/index.js";
import { EXAM_LANGUAGES } from "../utils/translations.js";

const pageNumber = z.number().int("Page numbers must be whole numbers").min(1).max(LIMITS.MAX_PAGE).nullish();

const passageSchema = z.object({
  source: z.enum(PASSAGE_SOURCES.map(({ value }) => value)),
  title: z.string().max(PASSAGE_LIMITS.MAX_TITLE).nullish(),
  text: z.string().min(1, "Paste the text of the passage").max(PASSAGE_LIMITS.MAX_TEXT).optional(),
  instructions: z.string().max(PASSAGE_LIMITS.MAX_INSTRUCTIONS).nullish(),
  length: z.number().int().min(PASSAGE_LIMITS.MIN_LENGTH).max(PASSAGE_LIMITS.MAX_LENGTH).optional(),
  pageFrom: pageNumber,
  pageTo: pageNumber,
});

/** Checks what the create and edit forms submit. */
export const assessmentSchema = z
  .object({
    title: z.string().trim().min(LIMITS.MIN_TITLE, "Title is required").max(LIMITS.MAX_TITLE, `Title cannot exceed ${LIMITS.MAX_TITLE} characters`),
    prompt: z.string().max(LIMITS.MAX_PROMPT, `AI instructions cannot exceed ${LIMITS.MAX_PROMPT} characters`).optional(),
    language: z.enum(EXAM_LANGUAGES.map((language) => language.value)).default("en"),
    maxAttempts: z.coerce
      .number()
      .int("Number of attempts must be a whole number")
      .min(LIMITS.MIN_ATTEMPTS, `Number of attempts must be at least ${LIMITS.MIN_ATTEMPTS}`)
      .max(LIMITS.MAX_ATTEMPTS, `Number of attempts cannot exceed ${LIMITS.MAX_ATTEMPTS}`)
      .default(1),
    externalLinks: z
      .array(z.string().url("Invalid URL"))
      .max(LIMITS.MAX_LINKS, `Maximum ${LIMITS.MAX_LINKS} resource links allowed`)
      .optional(),
    longAnswerRelease: z.enum(LONG_ANSWER_RELEASES.map(({ value }) => value)).optional(),

    questionBlocks: z
      .array(
        z
          .object({
            questionType: z.enum(QUESTION_TYPE_NAMES),
            questionCount: z.coerce
              .number()
              .int("Question count must be a whole number")
              .min(LIMITS.MIN_QUESTIONS, `Question count must be at least ${LIMITS.MIN_QUESTIONS}`)
              .max(LIMITS.MAX_QUESTIONS, `Question count cannot exceed ${LIMITS.MAX_QUESTIONS}`),
            durationPerQuestion: z.coerce
              .number()
              .int("Duration must be a whole number")
              .min(LIMITS.MIN_DURATION, `Duration must be at least ${LIMITS.MIN_DURATION} seconds`),
            numOptions: z.coerce.number().int().min(LIMITS.MIN_OPTIONS).max(LIMITS.MAX_OPTIONS).optional(),
            leftCount: z.coerce.number().int().min(LIMITS.MIN_PAIRS).max(LIMITS.MAX_PAIRS).optional(),
            rightCount: z.coerce.number().int().min(LIMITS.MIN_PAIRS).max(LIMITS.MAX_PAIRS).optional(),
            positiveMarks: z.coerce
              .number()
              .transform((v) => Math.abs(v))
              .refine((v) => v >= LIMITS.MIN_MARKS, `Positive marks must be at least ${LIMITS.MIN_MARKS}`)
              .refine(hasTwoDecimals, "Positive marks can have at most two decimals")
              .refine((v) => v <= LIMITS.MAX_MARKS, `Positive marks cannot exceed ${LIMITS.MAX_MARKS}`)
              .default(1),
            negativeMarks: z.coerce
              .number()
              .refine((v) => Math.abs(v) <= LIMITS.MAX_MARKS, `Negative marks deduction cannot exceed ${LIMITS.MAX_MARKS}`)
              .refine(hasTwoDecimals, "Negative marks can have at most two decimals")
              .default(0.25),
            marking: z
              .union([
                z.strictObject({ perPair: z.boolean() }),
                z.strictObject({ acceptsSameMeaning: z.boolean() }),
                z.strictObject({ partial: z.boolean() }),
                z.strictObject({
                  margin: z
                    .strictObject({ kind: z.enum(MARGIN_KINDS.map(({ value }) => value)), value: z.number().optional() })
                    .refine((margin) => getMarginError(margin) === null, "Enter how far from the right number an answer may be"),
                }),
                z.strictObject({
                  criteria: z
                    .array(
                      z.object({
                        key: z.enum(CRITERION_KEYS).optional(),
                        name: z.string().max(LIMITS.MAX_CRITERION_NAME).optional(),
                        description: z.string().max(LIMITS.MAX_CRITERION_DESCRIPTION).optional(),
                        weight: z.number().int().min(1).max(100),
                      })
                    )
                    .min(1)
                    .max(LIMITS.MAX_CRITERIA),
                }),
              ])
              .nullish(),
            instructions: z
              .string()
              .max(LIMITS.MAX_BLOCK_INSTRUCTIONS, `A block's instructions cannot exceed ${LIMITS.MAX_BLOCK_INSTRUCTIONS} characters`)
              .nullish(),
            settings: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).nullish(),
            thinkingLevel: z.enum(THINKING_LEVELS.map(({ value }) => value)).nullish(),
            difficulty: z.enum(BLOCK_DIFFICULTIES.map(({ value }) => value)).nullish(),
            pageFrom: pageNumber,
            pageTo: pageNumber,
            passage: z.number().int().min(0).optional(),
          })
          .refine((b) => !b.pageFrom || !b.pageTo || b.pageFrom <= b.pageTo, {
            message: "The last page cannot come before the first page",
            path: ["pageTo"],
          })
          .refine(
            (b) => Math.abs(Number(b.negativeMarks ?? 0)) <= Number(b.positiveMarks ?? 1),
            {
              message: "Negative marks deduction cannot exceed positive marks per question (total number)",
              path: ["negativeMarks"],
            }
          )
          .superRefine((block, ctx) => {
            const { size } = findQuestionType(block.questionType);
            const maxSeconds = getMaxSeconds(block.questionType);
            if (block.durationPerQuestion > maxSeconds) {
              ctx.addIssue({ code: "custom", path: ["durationPerQuestion"], message: `Duration cannot exceed ${maxSeconds} seconds` });
            }
            if (size?.missing && getSize(size, block) === undefined) {
              ctx.addIssue({ code: "custom", path: [Object.keys(size.fields)[0]], message: size.missing });
            }
            if (size && getSize(size, block) < size.min) {
              ctx.addIssue({ code: "custom", path: [Object.keys(size.fields)[0]], message: `Enter at least ${size.min}` });
            }
          })
      )
      .min(LIMITS.MIN_BLOCKS, "At least one question block is required")
      .max(LIMITS.MAX_BLOCKS, `Maximum ${LIMITS.MAX_BLOCKS} question blocks allowed`),
    passages: z.array(passageSchema).max(PASSAGE_LIMITS.MAX_PASSAGES).default([]),
  })
  .superRefine((data, ctx) => {
    const hasPrompt = data.prompt?.trim();
    const hasLinks = data.externalLinks?.some((l) => l.trim());
    const isEveryBlockGuided = data.questionBlocks.every((block) => block.passage !== undefined || block.instructions?.trim());

    if (!hasPrompt && !hasLinks && !isEveryBlockGuided) {
      ctx.addIssue({
        path: ["prompt"],
        message: "Provide AI instructions for the exam or for every question block, or add a link",
      });
    }
  });
