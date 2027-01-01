/** Gets the text of each passage for one exam: as it was pasted, cut out of the links, or written by the AI. */
import type { Assessment, Passage, PassageText } from "../../db/schema.js";
import { type EphemeralProviderConfig, generateContent } from "../../ai/generate.js";
import { isRecord, parseAiJson } from "../../ai/parse-json.js";
import { runWithConcurrency } from "../../utils/concurrency.js";
import { errorMessage } from "../../utils/errors.js";
import { GENERATION_CONCURRENCY, MAX_REPLY_TOKENS } from "./generation-limits.js";
import { takeExcerpt } from "./passage-excerpts.js";
import { COMBINED_ORDER, combineInline, combineLines, normalizeLang } from "./prompts/exam-languages.js";
import { buildPassagePrompt } from "./prompts/passage-prompt.js";
import type { QuestionPrompt } from "./prompts/question-prompt.js";
import type { PlannedCall } from "./question-writer.js";
import { isInScript } from "./question-checks.js";
import type { AssessmentContext } from "./source-context.js";
import { countWords } from "./word-count.js";

const DEFAULT_LENGTH = 250;
/** Four languages of a longer passage would not fit in one reply. */
const MAX_LENGTH_IN_ALL = 400;
/** How much of the linked content the AI gets for the facts, in words. */
const SOURCE_WORDS = 800;
const TRIES = 2;
/** The first try must have at least this share of the words asked for. */
const MIN_LENGTH_SHARE = 0.6;

interface PassagesInput {
  assessment: Pick<Assessment, "title" | "prompt">;
  passages: readonly Passage[];
  context: Pick<AssessmentContext, "passageTexts">;
  language: string;
  ephemeralProvider?: EphemeralProviderConfig;
}

const getLength = (passage: Passage, language: string): number => {
  const length = passage.length ?? DEFAULT_LENGTH;
  return normalizeLang(language) === "all" ? Math.min(length, MAX_LENGTH_IN_ALL) : length;
};

function buildPrompt({ assessment, passages, context, language }: PassagesInput, place: number): QuestionPrompt {
  const passage = passages[place]!;
  return buildPassagePrompt({
    assessment,
    passage,
    language,
    length: getLength(passage, language),
    source: takeExcerpt(context.passageTexts[place] ?? [], SOURCE_WORDS),
    place: { number: place + 1, total: passages.length },
  });
}

/** The prompts of the passages that the AI writes, for the instructor's AI Prompt tab. */
export const planPassageCalls = (input: PassagesInput): PlannedCall[] =>
  input.passages.flatMap((passage, place) => (passage.source === "ai" ? [{ ...buildPrompt(input, place), label: `passage ${place + 1}` }] : []));

/** Null when the reply has no usable passage in the right language. */
export function readPassage(raw: string, language: string): PassageText | null {
  const code = normalizeLang(language);
  const reply = parseAiJson(raw);
  if (!isRecord(reply)) return null;
  const read = (own: unknown, field: string) => (isRecord(own) && typeof own[field] === "string" ? own[field].trim() : "");
  if (code !== "all") {
    const text = read(reply, "text");
    return text && isInScript(text, code) ? { title: read(reply, "title") || null, text } : null;
  }
  const { translations } = reply;
  if (!isRecord(translations) || !COMBINED_ORDER.every((one) => read(translations[one], "text"))) return null;
  return {
    title: combineInline((one) => read(translations[one], "title")),
    text: combineLines((one) => read(translations[one], "text")),
  };
}

async function writeWithAi(input: PassagesInput, place: number): Promise<{ written: PassageText | null; error: unknown }> {
  const passage = input.passages[place]!;
  const { system, prompt } = buildPrompt(input, place);
  let best: PassageText | null = null;
  let error: unknown = null;
  for (let attempt = 0; attempt < TRIES; attempt++) {
    try {
      const raw = await generateContent(prompt, {
        system,
        maxOutputTokens: MAX_REPLY_TOKENS,
        temperature: 0.8,
        ephemeralProvider: input.ephemeralProvider,
      });
      const written = readPassage(raw, input.language);
      if (!written) continue;
      best = { ...written, title: passage.title ?? written.title };
      if (countWords(written.text) >= getLength(passage, input.language) * MIN_LENGTH_SHARE) break;
    } catch (err) {
      error ??= err;
      console.warn("[PassageWriter] An AI call failed:", errorMessage(err));
    }
  }
  return { written: best, error };
}

/** The passages that need no AI. Null for the others, and for an excerpt without any content to take it from. */
function takePassages({ passages, context }: PassagesInput): Array<PassageText | null> {
  const excerpts: string[] = [];
  return passages.map(({ source, title, text, length }, place) => {
    if (source === "pasted") return text ? { title, text } : null;
    if (source === "ai") return null;
    const excerpt = takeExcerpt(context.passageTexts[place] ?? [], length ?? DEFAULT_LENGTH, excerpts);
    if (!excerpt) return null;
    excerpts.push(excerpt);
    return { title, text: excerpt };
  });
}

/** As an exam may have them, for showing its prompts without asking the AI. */
export const samplePassages = (input: PassagesInput): Array<PassageText | null> =>
  takePassages(input).map((passage, place) =>
    input.passages[place]?.source === "ai" ? { title: null, text: "(The AI writes this passage first.)" } : passage
  );

/** In the order of the assessment. Null where there is no text, so that its questions are not written either. */
export async function writePassages(input: PassagesInput): Promise<{ passages: Array<PassageText | null>; error: unknown }> {
  const passages = takePassages(input);
  let error: unknown = null;
  const byAi = input.passages.flatMap(({ source }, place) => (source === "ai" ? [place] : []));
  await runWithConcurrency(byAi, GENERATION_CONCURRENCY, async (place) => {
    const result = await writeWithAi(input, place);
    passages[place] = result.written;
    if (!result.written) error ??= result.error;
  });
  return { passages, error };
}
