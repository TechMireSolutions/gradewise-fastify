/**
 * One-question-per-page generation: every question gets its own AI call whose
 * prompt contains only the text of that question's assigned PDF page.
 */
import { generateContent } from "../../ai/generate.js";
import {
  buildBlockPrompt,
  parseQuestionsFromAI,
  type QuestionBlockLike,
} from "./question-generation.js";
import { buildSinglePageContext, formatPageLabel, type SourcePage } from "./source-pages.js";

/** Parallel AI calls per paper; keeps provider rate limits in check. */
const PAGE_CALL_CONCURRENCY = 4;

export interface PageQuestionPrompt {
  /** 0-based position of the question in the paper. */
  questionIndex: number;
  block: QuestionBlockLike;
  page: SourcePage;
  prompt: string;
}

/**
 * Builds one prompt per question. Each prompt asks for exactly one question of
 * the block's type and includes only the text of its assigned page.
 */
export function buildPageQuestionPrompts(
  blocks: QuestionBlockLike[],
  assignments: SourcePage[],
  instructorPrompt: string,
  language: string,
  langLabel?: string
): PageQuestionPrompt[] {
  const totalUses = new Map<SourcePage, number>();
  for (const page of assignments) totalUses.set(page, (totalUses.get(page) ?? 0) + 1);
  const seenUses = new Map<SourcePage, number>();

  const prompts: PageQuestionPrompt[] = [];
  let questionIndex = 0;
  for (const block of blocks) {
    for (let i = 0; i < block.questionCount; i++) {
      const page = assignments[questionIndex];
      if (!page) return prompts;
      const part = (seenUses.get(page) ?? 0) + 1;
      seenUses.set(page, part);

      const context = buildSinglePageContext(page, { part, of: totalUses.get(page) ?? 1 });
      prompts.push({
        questionIndex,
        block,
        page,
        prompt: buildBlockPrompt({ ...block, questionCount: 1 }, instructorPrompt, context, language, langLabel),
      });
      questionIndex++;
    }
  }
  return prompts;
}

/** Joins the per-question prompts for display in the instructor's AI Prompt tab. */
export function describePageQuestionPrompts(prompts: PageQuestionPrompt[]): string {
  const sources = new Set(prompts.map((p) => p.page.sourceName ?? ""));
  return prompts
    .map(
      (p) =>
        `===== AI call ${p.questionIndex + 1} of ${prompts.length}: Question ${p.questionIndex + 1} ← ${formatPageLabel(p.page, sources.size > 1)} =====\n${p.prompt}`
    )
    .join("\n\n");
}

/**
 * Runs one AI call per question. Returns raw question objects in question
 * order; an entry is null when its call failed or returned nothing usable.
 * Throws only when every call failed, so a dead AI provider is still reported.
 */
export async function generateQuestionsPerPage(
  prompts: PageQuestionPrompt[]
): Promise<Array<Record<string, unknown> | null>> {
  const results: Array<Record<string, unknown> | null> = prompts.map(() => null);
  let firstError: unknown = null;
  let failures = 0;
  let next = 0;

  const worker = async (): Promise<void> => {
    while (next < prompts.length) {
      const item = prompts[next++] as PageQuestionPrompt;
      try {
        const raw = await generateContent(item.prompt, { maxOutputTokens: 2048, temperature: 0.7 });
        const [question] = parseQuestionsFromAI(raw, item.block.questionType) as Array<Record<string, unknown>>;
        results[item.questionIndex] = question && typeof question === "object" ? question : null;
      } catch (err) {
        failures++;
        firstError ??= err;
        console.error(
          `[PageQuestions] Question ${item.questionIndex + 1} (page ${item.page.pageNumber}) failed:`,
          err instanceof Error ? err.message : err
        );
      }
    }
  };

  await Promise.all(
    Array.from({ length: Math.min(PAGE_CALL_CONCURRENCY, prompts.length) }, () => worker())
  );

  if (prompts.length > 0 && failures === prompts.length) throw firstError;
  return results;
}
