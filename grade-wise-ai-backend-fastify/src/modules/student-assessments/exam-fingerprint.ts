import { createHash } from "node:crypto";
import type { Assessment, QuestionBlock } from "../../db/schema.js";
import { toBlockRows } from "../assessments/question-blocks.service.js";

/**
 * Changes when anything the questions are written from changes, and only then: moving the
 * closing time in the middle of an exam must not throw away what was prepared for it.
 */
export function getExamFingerprint(
  { title, prompt, externalLinks }: Pick<Assessment, "title" | "prompt" | "externalLinks">,
  blocks: QuestionBlock[]
): string {
  const content = [title, prompt, externalLinks, toBlockRows(blocks, 0, 0)];
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}
