import { ASSESSMENT_LIMITS, BLOCK_DIFFICULTIES, THINKING_LEVELS } from "../../../../config/assessmentRules.js";
import { describeSettings } from "../../../../config/questionTypes/index.js";
import { getLinkError } from "../../../../utils/sourceLinks.js";
import { PROMPT_DIRECTIVE_CHIPS } from "./aiSuggestions.js";
import { ASSESSMENT_PRESETS } from "./assessmentPresets.js";
import { getTypeMeta } from "./questionBlockTypes.js";

/** Figures and short descriptions of the assessment being built. No React here. */

const toNumber = (value) => Math.abs(Number(value) || 0);
const roundTwo = (value) => Math.round(value * 100) / 100;

/** Formats total seconds into a compact human-readable duration. */
export function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Math.round(Number(totalSeconds) || 0));
  if (seconds < 60) return `${seconds}s`;

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remSeconds = seconds % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;
  }
  return remSeconds > 0 ? `${minutes}m ${remSeconds}s` : `${minutes}m`;
}

/** What the questions of a block are like, how hard they are and from which PDF pages, in a few words each. */
export function describeBlockFocus({ questionType, settings, difficulty, thinkingLevel, pageFrom, pageTo }) {
  const thinking = THINKING_LEVELS.find(({ value }) => value === thinkingLevel)?.label;
  const level = BLOCK_DIFFICULTIES.find(({ value }) => value === difficulty)?.label;
  let pages = null;
  if (pageFrom && pageTo) pages = Number(pageFrom) === Number(pageTo) ? `PDF page ${pageTo}` : `PDF pages ${pageFrom}–${pageTo}`;
  else if (pageFrom) pages = `PDF page ${pageFrom} onwards`;
  else if (pageTo) pages = `PDF pages 1–${pageTo}`;
  return [...describeSettings(questionType, settings), level, thinking, pages].filter(Boolean);
}

/** One block's questions, marks and time. */
export function getBlockTotals(block) {
  const questions = toNumber(block.questionCount);
  return {
    questions,
    marks: roundTwo(questions * toNumber(block.positiveMarks)),
    seconds: questions * toNumber(block.durationPerQuestion),
    penalty: toNumber(block.negativeMarks),
  };
}

/** A block in one line, for its header. */
export function describeBlock(block) {
  const { questions, marks, seconds, penalty } = getBlockTotals(block);
  return [
    `${questions} ${questions === 1 ? "Q" : "Qs"}`,
    formatDuration(seconds),
    `+${marks} marks`,
    ...(penalty > 0 ? [`-${penalty}/wrong`] : []),
    ...describeBlockFocus(block),
    ...(block.instructions?.trim() ? ["AI instructions"] : []),
  ].join(" · ");
}

const hasText = (value) => Boolean(String(value ?? "").trim());

/** Whether the AI is told what to ask about without reading any link. Questions about a passage have their text in it. */
export const hasInstructions = (prompt, blocks) =>
  hasText(prompt) || (blocks.length > 0 && blocks.every((block) => block.passage || hasText(block.instructions)));

const hasUsableLink = (formData) => (formData?.externalLinks ?? []).some((url) => hasText(url) && !getLinkError(url));

/** Whether the AI would have anything to write questions from. */
export const hasUsableSource = (formData, blocks) => hasInstructions(formData?.prompt, blocks) || hasUsableLink(formData);

/** What the form itself offers as instructions. It says how to ask, never what about. */
const GENERAL_PHRASES = [...ASSESSMENT_PRESETS.map(({ starterPrompt }) => starterPrompt), ...PROMPT_DIRECTIVE_CHIPS];

/** Whether all that the AI is told is how to ask, so that only the title could name the subject. */
export function hasOnlyGeneralInstructions(formData, blocks) {
  if (!hasText(formData?.prompt) || hasUsableLink(formData)) return false;
  if (blocks.some((block) => hasText(block.instructions)) || blocks.every((block) => block.passage)) return false;
  return !hasText(GENERAL_PHRASES.reduce((rest, phrase) => rest.replaceAll(phrase, ""), formData.prompt));
}

/** Computes live assessment blueprint statistics, type breakdown, and readiness. */
export function computeAssessmentSummary(formData, questionBlocks = []) {
  const byType = new Map();
  const byThinking = new Map();
  const totals = { questions: 0, marks: 0, seconds: 0, penalty: 0 };

  for (const block of questionBlocks) {
    const { value: type, label, shortLabel, barClass } = getTypeMeta(block.questionType);
    const { questions, marks, seconds, penalty } = getBlockTotals(block);
    totals.questions += questions;
    totals.marks = roundTwo(totals.marks + marks);
    totals.seconds += seconds;
    totals.penalty += penalty;

    const entry = byType.get(type) ?? { type, label, shortLabel, barClass, questions: 0, marks: 0 };
    entry.questions += questions;
    entry.marks = roundTwo(entry.marks + marks);
    byType.set(type, entry);
    byThinking.set(block.thinkingLevel || "", roundTwo((byThinking.get(block.thinkingLevel || "") ?? 0) + marks));
  }

  const readiness = {
    title: String(formData?.title || "").trim().length >= ASSESSMENT_LIMITS.MIN_TITLE,
    source: hasUsableSource(formData, questionBlocks),
    blocks: questionBlocks.length <= ASSESSMENT_LIMITS.MAX_BLOCKS && totals.questions > 0,
  };

  return {
    totalQuestions: totals.questions,
    totalMarks: totals.marks,
    totalDurationSeconds: totals.seconds,
    formattedDuration: formatDuration(totals.seconds),
    hasNegativeMarking: totals.penalty > 0,
    blockCount: questionBlocks.length,
    typeBreakdown: [...byType.values()]
      .filter((entry) => entry.questions > 0)
      .map((entry) => ({ ...entry, percent: Math.round((entry.questions / totals.questions) * 100) })),
    /** Empty until a block has a level. Marks without one are last. */
    thinkingBreakdown:
      byThinking.size > (byThinking.has("") ? 1 : 0)
        ? [...THINKING_LEVELS, { value: "", label: "No preference" }]
            .filter(({ value }) => byThinking.get(value) > 0)
            .map(({ value, label }) => ({ value, label, marks: byThinking.get(value) }))
        : [],
    readiness: { ...readiness, ready: readiness.title && readiness.source && readiness.blocks },
  };
}
