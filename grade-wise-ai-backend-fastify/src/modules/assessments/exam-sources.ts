/** Whether an exam has something to be written from. Without that the AI would make questions up from the title. */
import type { Assessment, Passage, QuestionBlock } from "../../db/schema.js";
import { AppError, ValidationError } from "../../utils/errors.js";
import type { AssessmentContext } from "./source-context.js";

export const NOTHING_TO_WRITE_FROM = "NOTHING_TO_WRITE_FROM";

type SourcedBlock = Partial<Pick<QuestionBlock, "instructions" | "passage">>;
type SourcedPassage = Pick<Passage, "source" | "instructions">;

interface ExamParts {
  prompt?: string | null;
  blocks: readonly SourcedBlock[];
  passages: readonly SourcedPassage[];
  /** Whether the questions, and the passage at each place, have linked content. */
  hasContent: boolean;
  hasPassageContent: (place: number) => boolean;
}

/** What is missing, or null. Questions about a passage need nothing else. */
function findMissingSource({ prompt, blocks, passages, hasContent, hasPassageContent }: ExamParts): string | null {
  const hasPrompt = Boolean(prompt?.trim());
  const own = blocks.filter(({ passage }) => passage == null);
  // An exam without any blocks gets a default one.
  const needsSource = own.length > 0 || blocks.length === 0;
  const isInstructed = own.length > 0 && own.every(({ instructions }) => instructions?.trim());
  if (needsSource && !hasPrompt && !hasContent && !isInstructed) {
    return "Provide AI instructions for the whole exam or for every question block, or add a link.";
  }
  for (const [place, { source, instructions }] of passages.entries()) {
    if (source === "excerpt" && !hasPassageContent(place)) return `Passage ${place + 1} is taken from your links: add a link to a text.`;
    if (source === "ai" && !instructions?.trim() && !hasPrompt && !hasPassageContent(place)) {
      return `Passage ${place + 1}: tell the AI what to write about, or add a link.`;
    }
  }
  return null;
}

/** For saving: whether links can be read is found out later. */
export function assertHasSource({ externalLinks, ...parts }: Omit<ExamParts, "hasContent" | "hasPassageContent"> & { externalLinks?: string[] | null }): void {
  const hasLinks = Boolean(externalLinks?.length);
  const missing = findMissingSource({ ...parts, hasContent: hasLinks, hasPassageContent: () => hasLinks });
  if (missing) throw new ValidationError(missing);
}

/** For writing: what the links really hold counts. A single block with instructions is enough to begin with. */
export function hasSomethingToWriteFrom(
  { prompt }: Pick<Assessment, "prompt">,
  blocks: readonly SourcedBlock[],
  { assignments, passageTexts }: Pick<AssessmentContext, "assignments"> & Partial<Pick<AssessmentContext, "passageTexts">>,
  passages: readonly SourcedPassage[] = []
): boolean {
  const isPartlyInstructed = blocks.some(({ passage, instructions }) => passage == null && instructions?.trim());
  return (
    findMissingSource({
      prompt,
      blocks,
      passages,
      hasContent: assignments.length > 0 || isPartlyInstructed,
      hasPassageContent: (place) => (passageTexts?.[place]?.length ?? 0) > 0,
    }) === null
  );
}

/** For the instructor, so it names each link and what is wrong with it. */
export function explainNothingToWriteFrom({ failedLinks }: Pick<AssessmentContext, "failedLinks">): AppError {
  const reasons = failedLinks.map(({ url, message }) => `${url}: ${message}`).join(" ");
  return new AppError(
    NOTHING_TO_WRITE_FROM,
    `There is nothing to write questions from. ${reasons || "Add AI instructions or a link."}`,
    422
  );
}
