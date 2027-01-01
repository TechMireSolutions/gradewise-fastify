/** What a teacher may ask of a passage, and how passages and question blocks fit together. */
import { z } from "zod";
import { PASSAGE_SOURCES } from "../../db/schema.js";

/** Blocks of an assessment, those about passages included. Every one costs an exam more AI calls. */
export const MAX_BLOCKS = 20;
const MAX_PASSAGES = 10;
const MAX_PASSAGE_TITLE = 200;
/** About 3,500 English words. The AI reads the passage again for every few questions about it. */
const MAX_PASSAGE_TEXT = 20_000;
const MAX_PASSAGE_INSTRUCTIONS = 1_000;
const MIN_PASSAGE_WORDS = 50;
const MAX_PASSAGE_WORDS = 1_000;

export const PageNumberSchema = z.number().int().min(1).max(10_000).nullish();

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .nullish()
    .transform((text) => text || null);

/** A passage as it is printed or asked about, whatever its source was. */
export const PassageTextSchema = z.object({
  title: optionalText(MAX_PASSAGE_TITLE, `A passage's title cannot exceed ${MAX_PASSAGE_TITLE} characters`),
  text: z.string().trim().min(1).max(MAX_PASSAGE_TEXT, `A passage cannot exceed ${MAX_PASSAGE_TEXT} characters`),
});

/** Passages that questions refer to by their place in the list. */
export const PaperPassagesSchema = z.array(PassageTextSchema).max(MAX_PASSAGES);

/** Those of a saved paper, where a text may still be missing. */
export const SavedPassagesSchema = z
  .array(PassageTextSchema.extend({ text: z.string().max(MAX_PASSAGE_TEXT) }))
  .max(MAX_PASSAGES);

const PassageSchema = PassageTextSchema.extend({
  source: z.enum(PASSAGE_SOURCES),
  text: PassageTextSchema.shape.text.nullish(),
  instructions: optionalText(MAX_PASSAGE_INSTRUCTIONS, `A passage's instructions cannot exceed ${MAX_PASSAGE_INSTRUCTIONS} characters`),
  pageFrom: PageNumberSchema,
  pageTo: PageNumberSchema,
  length: z.number().int().min(MIN_PASSAGE_WORDS).max(MAX_PASSAGE_WORDS).nullish(),
})
  .refine(({ source, text }) => source !== "pasted" || Boolean(text), { message: "Paste the text of this passage", path: ["text"] })
  .refine(({ source, length }) => source === "pasted" || Boolean(length), {
    message: "Say how many words this passage should have",
    path: ["length"],
  })
  .refine(({ pageFrom, pageTo }) => !pageFrom || !pageTo || pageFrom <= pageTo, {
    message: "The first page cannot come after the last page",
    path: ["pageTo"],
  });
export type PassageInput = z.infer<typeof PassageSchema>;

export const PassagesSchema = z.array(PassageSchema).max(MAX_PASSAGES, `An assessment can have at most ${MAX_PASSAGES} passages`);

/** The place of the passage that a block or question is about. */
export const PassagePositionSchema = z.number().int().min(0).max(MAX_PASSAGES - 1).nullish();

interface WithPassages {
  questionBlocks?: Array<{ passage?: number | null }>;
  passages?: PassageInput[];
}

/**
 * Every passage has questions, and they stand together: blocks without a passage come first, then those
 * of each passage in turn. Students then read a passage once, and the exam looks the same on paper.
 */
export function checkPassages({ questionBlocks, passages }: WithPassages, ctx: z.RefinementCtx): void {
  if (!questionBlocks) {
    if (passages) ctx.addIssue({ code: "custom", message: "Send the question blocks together with the passages", path: ["passages"] });
    return;
  }
  const count = passages?.length ?? 0;
  const places = questionBlocks.map(({ passage }) => passage ?? -1);
  places.forEach((place, index) => {
    if (place >= count) ctx.addIssue({ code: "custom", message: "This block is about a passage that does not exist", path: ["questionBlocks", index, "passage"] });
    else if (place < (places[index - 1] ?? -1)) {
      ctx.addIssue({ code: "custom", message: "The blocks of a passage must stand together, after all other blocks", path: ["questionBlocks", index, "passage"] });
    }
  });
  for (let place = 0; place < count; place++) {
    if (!places.includes(place)) ctx.addIssue({ code: "custom", message: "Add questions about this passage, or remove it", path: ["passages", place] });
  }
}
