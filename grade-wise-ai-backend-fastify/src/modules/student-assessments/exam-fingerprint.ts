import { createHash } from "node:crypto";
import type { Assessment, NewQuestionBlock, QuestionBlock } from "../../db/schema.js";
import { toBlockRows } from "../assessments/question-blocks.service.js";

/** Leaves out what is not set, so that exams prepared before blocks had these stay valid. */
const withoutUnset = ({ marking, thinkingLevel, settings, ...row }: NewQuestionBlock) => ({
  ...row,
  ...(marking && { marking }),
  ...(thinkingLevel && { thinkingLevel }),
  ...(settings && { settings }),
});

/**
 * Changes when anything the questions are written from changes, and only then: moving the
 * closing time in the middle of an exam must not throw away what was prepared for it.
 */
export function getExamFingerprint(
  { title, prompt, externalLinks }: Pick<Assessment, "title" | "prompt" | "externalLinks">,
  blocks: QuestionBlock[]
): string {
  const content = [title, prompt, externalLinks, toBlockRows(blocks, 0, 0).map(withoutUnset)];
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}
