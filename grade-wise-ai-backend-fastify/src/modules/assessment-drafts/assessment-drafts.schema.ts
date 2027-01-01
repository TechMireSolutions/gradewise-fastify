import { z } from "zod";

/** Ten pasted passages of the longest kind, and everything else. */
const MAX_DRAFT_LENGTH = 300_000;

export const SaveDraftSchema = z.object({
  /** The form as it stands, so it may be incomplete. The form checks it again when it is restored. */
  content: z
    .record(z.string().max(50), z.unknown())
    .refine((content) => JSON.stringify(content).length <= MAX_DRAFT_LENGTH, "This draft is too long to save"),
  /** The revision this one follows. Null for a new draft. */
  revision: z.number().int().positive().nullable(),
});
export type SaveDraftInput = z.infer<typeof SaveDraftSchema>;
