import { createHash } from "node:crypto";
import type { Assessment, NewQuestionBlock, Passage, QuestionBlock } from "../../db/schema.js";
import { SOURCE_TEXT_VERSION } from "../assessments/content-cleaning.js";
import { toPassageRows } from "../assessments/passages.service.js";
import { toBlockRows } from "../assessments/question-blocks.service.js";

/** Leaves out what is not set, so that exams prepared before blocks had these stay valid. */
const withoutUnset = ({ marking, thinkingLevel, settings, passage, ...row }: NewQuestionBlock) => ({
  ...row,
  ...(marking && { marking }),
  ...(thinkingLevel && { thinkingLevel }),
  ...(settings && { settings }),
  ...(typeof passage === "number" && { passage }),
});

/**
 * Changes when anything the questions are written from changes, and only then: moving the
 * closing time in the middle of an exam must not throw away what was prepared for it.
 */
export function getExamFingerprint(
  { title, prompt, externalLinks }: Pick<Assessment, "title" | "prompt" | "externalLinks">,
  blocks: QuestionBlock[],
  passages: Passage[],
  /** What was read from the links (`loadSourceVersions`). Empty for links from before sources were stored. */
  sources: readonly string[] = []
): string {
  const content = [
    title,
    prompt,
    externalLinks,
    toBlockRows(blocks, 0, 0).map(withoutUnset),
    ...(passages.length > 0 ? [toPassageRows(passages, 0)] : []),
    ...(externalLinks?.length ? [SOURCE_TEXT_VERSION] : []),
    ...(sources.length > 0 ? [sources] : []),
  ];
  return createHash("sha256").update(JSON.stringify(content)).digest("hex");
}
