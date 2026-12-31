import { ASSESSMENT_LIMITS, BLOCK_DIFFICULTIES } from "../../../../config/assessmentRules.js";

/** Pure helpers for the instructor create and edit assessment forms. */

export const DRAFT_STORAGE_KEY = "gradewise_create_assessment_draft_v1";

export const QUESTION_TYPE_META = {
  multiple_choice: {
    value: "multiple_choice",
    label: "Multiple Choice",
    shortLabel: "MCQ",
    defaultCount: 5,
    defaultDuration: 60,
    defaultPositiveMarks: 1,
    defaultNegativeMarks: 0,
    numOptions: 4,
    leftCount: 4,
    rightCount: 4,
    barClass: "bg-indigo-500",
    description: "Single-best-answer choices (A–F)",
    suggestions: [
      "Use common mistakes as the wrong options.",
      "Avoid \"all of the above\" and \"none of the above\".",
      "Start each question with a short scenario.",
    ],
  },
  short_answer: {
    value: "short_answer",
    label: "Short Answer",
    shortLabel: "Short",
    defaultCount: 3,
    defaultDuration: 120,
    defaultPositiveMarks: 2,
    defaultNegativeMarks: 0,
    numOptions: 4,
    leftCount: 4,
    rightCount: 4,
    barClass: "bg-emerald-500",
    description: "Conceptual answers evaluated semantically",
    suggestions: [
      "Ask for reasons, not definitions.",
      "Base each question on a short case study.",
      "Make each answer possible in two or three sentences.",
    ],
  },
  true_false: {
    value: "true_false",
    label: "True / False",
    shortLabel: "T/F",
    defaultCount: 5,
    defaultDuration: 30,
    defaultPositiveMarks: 1,
    defaultNegativeMarks: 0,
    numOptions: 4,
    leftCount: 4,
    rightCount: 4,
    barClass: "bg-amber-500",
    description: "Factual binary statements",
    suggestions: [
      "Use an equal number of true and false statements.",
      "Base false statements on common misconceptions.",
      "Avoid words like \"always\" and \"never\".",
    ],
  },
  fill_in_the_blank: {
    value: "fill_in_the_blank",
    label: "Fill in the Blank",
    shortLabel: "Blank",
    defaultCount: 4,
    defaultDuration: 45,
    defaultPositiveMarks: 1,
    defaultNegativeMarks: 0,
    numOptions: 4,
    leftCount: 4,
    rightCount: 4,
    barClass: "bg-violet-500",
    description: "Key-term completion statements",
    suggestions: [
      "Leave out key terms, not small words.",
      "Make sure only one answer fits each blank.",
      "Put the blank near the end of the sentence.",
    ],
  },
  matching: {
    value: "matching",
    label: "Matching",
    shortLabel: "Match",
    defaultCount: 2,
    defaultDuration: 90,
    defaultPositiveMarks: 2,
    defaultNegativeMarks: 0,
    numOptions: 4,
    leftCount: 4,
    rightCount: 4,
    barClass: "bg-sky-500",
    description: "1-to-1 column pairing exercises",
    suggestions: [
      "Match terms with their definitions.",
      "Match causes with their effects.",
      "Keep all items in a question on one topic.",
    ],
  },
};

export const QUESTION_TYPE_LIST = Object.values(QUESTION_TYPE_META);

export const DURATION_PRESETS = [
  { seconds: 30, label: "30s" },
  { seconds: 45, label: "45s" },
  { seconds: 60, label: "1m" },
  { seconds: 90, label: "1.5m" },
  { seconds: 120, label: "2m" },
  { seconds: 180, label: "3m" },
  { seconds: 300, label: "5m" },
];

export const ATTEMPT_PRESETS = [1, 2, 3, 5];

export const PROMPT_DIRECTIVE_CHIPS = [
  "Focus on conceptual understanding rather than rote memorization.",
  "Include applied problem-solving and analytical scenarios.",
  "Graduate difficulty smoothly from foundational to challenging.",
  "Ground questions in practical real-world examples.",
  "Avoid ambiguous phrasing and trivial recall items.",
  "Test common misconceptions and edge cases.",
];

/** The text with `phrase` added on a line of its own, or taken out if it is there. */
export function toggleSuggestion(text, phrase) {
  const current = String(text || "");
  if (current.includes(phrase)) {
    return current
      .replace(phrase, "")
      .replace(/\n{3,}/g, "\n\n")
      .replace(/[ \t]{2,}/g, " ")
      .trim();
  }
  return [current.trim(), phrase].filter(Boolean).join("\n");
}

const hasInstructions = (block) => Boolean(block.instructions?.trim());
const allHaveInstructions = (blocks) => blocks.length > 0 && blocks.every(hasInstructions);

/** Whether the instructor wrote something in a block that replacing the blocks would lose. */
export const hasWrittenBlocks = (blocks) => blocks.some(hasInstructions);

/** A block's difficulty and PDF pages in a few words each. */
export function describeBlockFocus({ difficulty, pageFrom, pageTo }) {
  const level = BLOCK_DIFFICULTIES.find(({ value }) => value === difficulty)?.label;
  let pages = null;
  if (pageFrom && pageTo) pages = Number(pageFrom) === Number(pageTo) ? `PDF page ${pageTo}` : `PDF pages ${pageFrom}–${pageTo}`;
  else if (pageFrom) pages = `PDF page ${pageFrom} onwards`;
  else if (pageTo) pages = `PDF pages 1–${pageTo}`;
  return [level, pages].filter(Boolean);
}

/** A preset's question block: the type's defaults plus what the preset changes. */
function presetBlock(questionType, questionCount, overrides = {}) {
  const meta = QUESTION_TYPE_META[questionType];
  return {
    questionType,
    questionCount,
    durationPerQuestion: meta.defaultDuration,
    numOptions: meta.numOptions,
    leftCount: meta.leftCount,
    rightCount: meta.rightCount,
    positiveMarks: meta.defaultPositiveMarks,
    negativeMarks: meta.defaultNegativeMarks,
    ...overrides,
  };
}

export const ASSESSMENT_PRESETS = [
  {
    id: "quick_quiz",
    label: "Quick Quiz",
    description: "Fast diagnostic check",
    maxAttempts: 2,
    starterPrompt:
      "Create a concise diagnostic quiz focusing on core definitions and foundational understanding.",
    blocks: [
      presetBlock("multiple_choice", 5, { durationPerQuestion: 45 }),
      presetBlock("true_false", 3),
    ],
  },
  {
    id: "balanced_midterm",
    label: "Balanced Midterm",
    description: "Mixed objective & written",
    maxAttempts: 1,
    starterPrompt:
      "Generate a balanced midterm covering conceptual mastery and practical application across topics.",
    blocks: [
      presetBlock("multiple_choice", 8, { negativeMarks: -0.25 }),
      presetBlock("fill_in_the_blank", 4),
      presetBlock("short_answer", 3, { durationPerQuestion: 140, positiveMarks: 3 }),
    ],
  },
  {
    id: "concept_vocab",
    label: "Concept & Vocab",
    description: "Terms, pairs & recall",
    maxAttempts: 2,
    starterPrompt:
      "Emphasize accurate terminology, definitions, and relationships between key concepts.",
    blocks: [
      presetBlock("fill_in_the_blank", 5),
      presetBlock("matching", 2),
      presetBlock("true_false", 4),
    ],
  },
  {
    id: "comprehensive_exam",
    label: "Comprehensive Exam",
    description: "All 5 question formats",
    maxAttempts: 1,
    starterPrompt:
      "Design a comprehensive exam spanning all difficulty tiers with conceptual, analytical, and terminology questions.",
    blocks: [
      presetBlock("multiple_choice", 10, { negativeMarks: -0.25 }),
      presetBlock("true_false", 4),
      presetBlock("fill_in_the_blank", 4),
      presetBlock("matching", 2),
      presetBlock("short_answer", 4, { durationPerQuestion: 180, positiveMarks: 3 }),
    ],
  },
];

let fallbackCounter = 0;

/** Generates a stable unique key for dynamic form rows (blocks / links). */
export function createUniqueId(prefix = "item") {
  if (typeof globalThis !== "undefined" && typeof globalThis.crypto?.randomUUID === "function") {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }
  fallbackCounter += 1;
  return `${prefix}-${Date.now()}-${fallbackCounter}`;
}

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

/** Classifies a resource link URL for instant inline feedback. */
export function classifyExternalLink(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) {
    return { status: "empty", kind: null, host: null, warning: null, error: null };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      status: "invalid",
      kind: null,
      host: null,
      warning: null,
      error: "Enter a complete URL starting with https://",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      status: "invalid",
      kind: null,
      host: parsed.hostname || null,
      warning: null,
      error: "Only https:// or http:// links are supported.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  const isGoogleDrive = host === "drive.google.com" || host === "docs.google.com";
  const isFolder = isGoogleDrive && /\/drive\/(?:u\/\d+\/)?folders\//i.test(parsed.pathname);

  if (isFolder) {
    return {
      status: "valid",
      kind: "google_drive_folder",
      host,
      warning: "Folder link detected — share a direct Google Drive PDF file link instead.",
      error: null,
    };
  }

  const warning =
    parsed.protocol === "http:" ? "Prefer https:// for secure resource fetching." : null;

  if (isGoogleDrive) {
    return {
      status: "valid",
      kind: "google_drive",
      host,
      warning,
      error: null,
    };
  }

  return {
    status: "valid",
    kind: "web",
    host,
    warning,
    error: null,
  };
}

/** Whether any link is a Google Drive file, which is read as a PDF with pages. */
export const hasPdfLink = (urls = []) => urls.some((url) => classifyExternalLink(url).kind === "google_drive");

/** Whether a link points to a file or page the AI can read. Drive folders cannot be read. */
function isUsableSource({ status, kind }) {
  return status === "valid" && kind !== "google_drive_folder";
}

function roundTwo(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/** Computes live assessment blueprint statistics, type breakdown, and readiness. */
export function computeAssessmentSummary(formData, questionBlocks = []) {
  const byType = new Map();
  let totalQuestions = 0;
  let totalDurationSeconds = 0;
  let totalMarks = 0;
  let hasNegativeMarking = false;

  for (const block of questionBlocks) {
    const type = block.questionType || "multiple_choice";
    const meta = QUESTION_TYPE_META[type] || QUESTION_TYPE_META.multiple_choice;
    const count = Math.max(0, Number(block.questionCount) || 0);
    const duration = Math.max(0, Number(block.durationPerQuestion) || 0);
    const pos = Math.max(0, Math.abs(Number(block.positiveMarks) || 0));
    const neg = Math.abs(Number(block.negativeMarks) || 0);

    if (neg > 0) hasNegativeMarking = true;

    const blockMarks = roundTwo(count * pos);
    totalQuestions += count;
    totalDurationSeconds += count * duration;
    totalMarks = roundTwo(totalMarks + blockMarks);

    const existing = byType.get(type) || {
      type,
      label: meta.label,
      shortLabel: meta.shortLabel,
      barClass: meta.barClass,
      questions: 0,
      marks: 0,
    };
    existing.questions += count;
    existing.marks = roundTwo(existing.marks + blockMarks);
    byType.set(type, existing);
  }

  const typeBreakdown = Array.from(byType.values())
    .filter((entry) => entry.questions > 0)
    .map((entry) => ({
      ...entry,
      percent: totalQuestions > 0 ? Math.round((entry.questions / totalQuestions) * 100) : 0,
    }));

  const links = Array.isArray(formData?.externalLinks) ? formData.externalLinks : [];
  const validLinkCount = links.filter((url) => isUsableSource(classifyExternalLink(url))).length;
  const hasPrompt = Boolean(formData?.prompt && String(formData.prompt).trim().length > 0);
  const titleValid = String(formData?.title || "").trim().length >= ASSESSMENT_LIMITS.MIN_TITLE;
  const blocksValid =
    questionBlocks.length >= ASSESSMENT_LIMITS.MIN_BLOCKS &&
    questionBlocks.length <= ASSESSMENT_LIMITS.MAX_BLOCKS &&
    totalQuestions > 0;
  const hasValidSource = hasPrompt || validLinkCount > 0 || allHaveInstructions(questionBlocks);

  return {
    totalQuestions,
    totalMarks,
    totalDurationSeconds,
    formattedDuration: formatDuration(totalDurationSeconds),
    hasNegativeMarking,
    blockCount: questionBlocks.length,
    typeBreakdown,
    validLinkCount,
    hasValidSource,
    readiness: {
      title: titleValid,
      source: hasValidSource,
      blocks: blocksValid,
      ready: titleValid && hasValidSource && blocksValid,
    },
  };
}

/**
 * Validates the builder form against backend-aligned limits.
 * Returns field errors keyed by exact DOM input IDs for focus routing & ARIA.
 */
export function validateAssessmentBuilder(formData, questionBlocks = []) {
  const errors = {};
  const setError = (id, message) => {
    if (!errors[id]) errors[id] = message;
  };

  const title = String(formData?.title || "").trim();
  if (title.length < ASSESSMENT_LIMITS.MIN_TITLE) {
    setError("title", `Title must be at least ${ASSESSMENT_LIMITS.MIN_TITLE} characters.`);
  } else if (title.length > ASSESSMENT_LIMITS.MAX_TITLE) {
    setError("title", `Title cannot exceed ${ASSESSMENT_LIMITS.MAX_TITLE} characters.`);
  }

  const rawAttempts = formData?.maxAttempts;
  const attempts = Number(rawAttempts);
  if (
    rawAttempts === "" ||
    rawAttempts === null ||
    rawAttempts === undefined ||
    !Number.isInteger(attempts) ||
    attempts < ASSESSMENT_LIMITS.MIN_ATTEMPTS ||
    attempts > ASSESSMENT_LIMITS.MAX_ATTEMPTS
  ) {
    setError(
      "maxAttempts",
      `Attempts must be a whole number between ${ASSESSMENT_LIMITS.MIN_ATTEMPTS} and ${ASSESSMENT_LIMITS.MAX_ATTEMPTS}.`
    );
  }

  const prompt = String(formData?.prompt || "");
  if (prompt.length > ASSESSMENT_LIMITS.MAX_PROMPT) {
    setError("prompt", `Prompt cannot exceed ${ASSESSMENT_LIMITS.MAX_PROMPT} characters.`);
  }

  const links = Array.isArray(formData?.externalLinks) ? formData.externalLinks : [];
  let validLinkCount = 0;
  let nonEmptyLinkCount = 0;

  links.forEach((rawUrl, index) => {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) return;
    nonEmptyLinkCount += 1;
    const classified = classifyExternalLink(trimmed);
    if (classified.status === "invalid") {
      setError(`external-link-${index}`, classified.error || "Enter a valid URL.");
    } else if (isUsableSource(classified)) {
      validLinkCount += 1;
    }
  });

  if (nonEmptyLinkCount > ASSESSMENT_LIMITS.MAX_LINKS) {
    setError("external-link-0", `Maximum ${ASSESSMENT_LIMITS.MAX_LINKS} resource links allowed.`);
  }

  if (!prompt.trim() && validLinkCount === 0 && !allHaveInstructions(questionBlocks)) {
    setError("prompt", "Provide AI instructions here or in every question block, or add a valid resource link.");
  }

  if (questionBlocks.length < ASSESSMENT_LIMITS.MIN_BLOCKS) {
    setError("questionBlocks", "Add at least one question block.");
  } else if (questionBlocks.length > ASSESSMENT_LIMITS.MAX_BLOCKS) {
    setError("questionBlocks", `Maximum ${ASSESSMENT_LIMITS.MAX_BLOCKS} question blocks allowed.`);
  }

  questionBlocks.forEach((block, index) => {
    const rawCount = block.questionCount;
    const count = Number(rawCount);
    if (
      rawCount === "" ||
      rawCount === null ||
      rawCount === undefined ||
      !Number.isInteger(count) ||
      count < ASSESSMENT_LIMITS.MIN_QUESTIONS ||
      count > ASSESSMENT_LIMITS.MAX_QUESTIONS
    ) {
      setError(
        `questionCount-${index}`,
        `Enter a whole number from ${ASSESSMENT_LIMITS.MIN_QUESTIONS} to ${ASSESSMENT_LIMITS.MAX_QUESTIONS}.`
      );
    }

    const rawDuration = block.durationPerQuestion;
    const duration = Number(rawDuration);
    if (
      rawDuration === "" ||
      rawDuration === null ||
      rawDuration === undefined ||
      !Number.isInteger(duration) ||
      duration < ASSESSMENT_LIMITS.MIN_DURATION ||
      duration > ASSESSMENT_LIMITS.MAX_DURATION
    ) {
      setError(
        `duration-${index}`,
        `Duration must be ${ASSESSMENT_LIMITS.MIN_DURATION}–${ASSESSMENT_LIMITS.MAX_DURATION} seconds.`
      );
    }

    if (block.questionType === "multiple_choice") {
      const options = Number(block.numOptions);
      if (
        block.numOptions === "" ||
        block.numOptions === null ||
        block.numOptions === undefined ||
        !Number.isInteger(options) ||
        options < ASSESSMENT_LIMITS.MIN_OPTIONS ||
        options > ASSESSMENT_LIMITS.MAX_OPTIONS
      ) {
        setError(
          `options-${index}`,
          `Choices must be between ${ASSESSMENT_LIMITS.MIN_OPTIONS} and ${ASSESSMENT_LIMITS.MAX_OPTIONS}.`
        );
      }
    }

    if (block.questionType === "matching") {
      const pairs = Number(block.leftCount ?? block.rightCount);
      if (
        !Number.isInteger(pairs) ||
        pairs < ASSESSMENT_LIMITS.MIN_PAIRS ||
        pairs > ASSESSMENT_LIMITS.MAX_PAIRS
      ) {
        setError(
          `left-count-${index}`,
          `Matching pairs must be between ${ASSESSMENT_LIMITS.MIN_PAIRS} and ${ASSESSMENT_LIMITS.MAX_PAIRS}.`
        );
      }
    }

    const rawPos = block.positiveMarks;
    const pos = Number(rawPos);
    const posInvalid =
      rawPos === "" ||
      rawPos === "-" ||
      rawPos === null ||
      rawPos === undefined ||
      Number.isNaN(pos) ||
      Math.abs(pos) <= 0 ||
      Math.abs(pos) > ASSESSMENT_LIMITS.MAX_MARKS;

    if (posInvalid) {
      setError(
        `positiveMarks-${index}`,
        `Positive marks must be greater than 0 and at most ${ASSESSMENT_LIMITS.MAX_MARKS}.`
      );
    }

    const rawNeg = block.negativeMarks;
    const neg =
      rawNeg === "" || rawNeg === "-" || rawNeg === "-." || rawNeg === "-0." || rawNeg == null
        ? 0
        : Number(rawNeg);

    if (Number.isNaN(neg) || Math.abs(neg) > ASSESSMENT_LIMITS.MAX_MARKS) {
      setError(
        `negativeMarks-${index}`,
        `Negative marks deduction cannot exceed ${ASSESSMENT_LIMITS.MAX_MARKS}.`
      );
    } else if (!posInvalid && Math.abs(neg) > Math.abs(pos)) {
      setError(
        `negativeMarks-${index}`,
        "Negative marks deduction cannot exceed positive marks per question."
      );
    }

    for (const field of ["pageFrom", "pageTo"]) {
      const page = Number(block[field] || 1);
      if (!Number.isInteger(page) || page < 1 || page > ASSESSMENT_LIMITS.MAX_PAGE) {
        setError(`${field}-${index}`, `Enter a whole number from 1 to ${ASSESSMENT_LIMITS.MAX_PAGE}.`);
      }
    }
    if (block.pageFrom && block.pageTo && Number(block.pageFrom) > Number(block.pageTo)) {
      setError(`pageTo-${index}`, "The last page cannot come before the first page.");
    }

    if (String(block.instructions || "").length > ASSESSMENT_LIMITS.MAX_BLOCK_INSTRUCTIONS) {
      setError(
        `instructions-${index}`,
        `Instructions cannot exceed ${ASSESSMENT_LIMITS.MAX_BLOCK_INSTRUCTIONS} characters.`
      );
    }
  });

  const keys = Object.keys(errors);
  return {
    valid: keys.length === 0,
    errors,
    firstErrorId: keys[0] || null,
  };
}

/** Builds a new question block populated with recommended defaults for its type. */
export function createBlockForType(type = "multiple_choice") {
  const meta = QUESTION_TYPE_META[type] || QUESTION_TYPE_META.multiple_choice;
  return {
    id: createUniqueId("block"),
    questionType: meta.value,
    questionCount: meta.defaultCount,
    durationPerQuestion: meta.defaultDuration,
    numOptions: meta.numOptions,
    leftCount: meta.leftCount,
    rightCount: meta.rightCount,
    positiveMarks: meta.defaultPositiveMarks,
    negativeMarks: meta.defaultNegativeMarks,
    instructions: "",
    difficulty: "",
    pageFrom: "",
    pageTo: "",
  };
}
