import { findQuestionType } from "../../config/questionTypes/index.js";
import { getQuestionType } from "../../utils/questionTypes.js";
import { getPaperBody } from "./paperModalHelpers.js";
import { isAboutPassage } from "./paperPassages.js";

/** Choices of text across the page. "custom" prints `watermarkText`. */
export const WATERMARKS = ["none", "confidential", "sample", "custom"];
export const MAX_WATERMARK_LENGTH = 30;

const STORAGE_KEY = "gradewise_paper_settings";

/** Settings kept in this browser for the next paper, with the values they may have. */
const REMEMBERED = {
  instituteName: (value) => typeof value === "string",
  teacherName: (value) => typeof value === "string",
  className: (value) => typeof value === "string",
  logo: (value) => typeof value === "string" && value.startsWith("data:image/jpeg;base64,"),
  pageSize: (value) => ["A4", "A5", "LETTER"].includes(value),
  textSize: (value) => ["small", "normal", "large"].includes(value),
  columns: (value) => [1, 2].includes(value),
  sectionStart: (value) => ["continue", "column", "page"].includes(value),
  versionCount: (value) => [1, 2, 3, 4].includes(value),
  includeStudentInfo: (value) => typeof value === "boolean",
  includeAnswerSheet: (value) => typeof value === "boolean",
  showMarksPerQuestion: (value) => typeof value === "boolean",
  shortAnswerLines: (value) => value === "marks" || (Number.isInteger(value) && value >= 0 && value <= 8),
  showMarksTable: (value) => typeof value === "boolean",
  watermark: (value) => WATERMARKS.includes(value),
  watermarkText: (value) => typeof value === "string",
};

export const DEFAULT_SETTINGS = {
  instituteName: "",
  teacherName: "",
  examTitle: "",
  className: "",
  subjectName: "",
  paperDate: "",
  paperTime: "",
  /** Null means the value worked out from the questions. */
  paperDuration: null,
  totalMarks: null,
  notes: "",
  logo: "",
  pageSize: "A4",
  textSize: "normal",
  columns: 1,
  sectionStart: "continue",
  /** How many questions to answer, by question type. A type left out means all. */
  sectionAttempts: {},
  versionCount: 1,
  includeStudentInfo: true,
  includeAnswerSheet: false,
  showMarksPerQuestion: true,
  /** As many as the question has marks, or a fixed number. */
  shortAnswerLines: "marks",
  showMarksTable: false,
  watermark: "none",
  watermarkText: "",
};

/** Keeps only settings that still exist and still have a possible value. */
export function pickRememberedSettings(saved) {
  return Object.fromEntries(
    Object.entries(REMEMBERED)
      .filter(([name, isValid]) => isValid(saved?.[name]))
      .map(([name]) => [name, saved[name]])
  );
}

export function readSavedSettings() {
  try {
    return pickRememberedSettings(JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    return {};
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(pickRememberedSettings(settings)));
  } catch {
    // The browser refuses storage: the settings last until the dialog closes.
  }
}

/** Settings of a paper from the server. The logo is only ever kept in this browser. */
export const restoreSettings = (saved) => ({
  ...DEFAULT_SETTINGS,
  ...Object.fromEntries(
    Object.entries(saved ?? {}).filter(
      ([name, value]) => name in DEFAULT_SETTINGS && name !== "logo" && (REMEMBERED[name]?.(value) ?? true)
    )
  ),
  logo: readSavedSettings().logo ?? "",
});

const arabicHours = (hours) => {
  if (hours === 1) return "ساعة";
  if (hours === 2) return "ساعتان";
  return hours <= 10 ? `${hours} ساعات` : `${hours} ساعة`;
};

const DURATION_TEXT = {
  en: { hours: (n) => `${n} Hour${n > 1 ? "s" : ""}`, minutes: (n) => `${n} Min${n === 1 ? "" : "s"}`, join: " " },
  ur: { hours: (n) => `${n} ${n > 1 ? "گھنٹے" : "گھنٹہ"}`, minutes: (n) => `${n} منٹ`, join: " " },
  ar: { hours: arabicHours, minutes: (n) => `${n} دقيقة`, join: " و " },
  fa: { hours: (n) => `${n} ساعت`, minutes: (n) => `${n} دقیقه`, join: " و " },
};

export function formatPaperDuration(totalSeconds, language) {
  const text = DURATION_TEXT[language] ?? DURATION_TEXT.en;
  const totalMinutes = Math.max(1, Math.round(totalSeconds / 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return [hours > 0 && text.hours(hours), minutes > 0 && text.minutes(minutes)].filter(Boolean).join(text.join);
}

const sum = (values) => values.reduce((total, value) => total + value, 0);

/**
 * The paper's sections, one per question type and one per passage, from its questions or, before they are
 * loaded, the blocks. A section about a passage has no `type`.
 */
function getSections(blocks, questions) {
  const sections = new Map();
  const add = (type, passage, marks) => {
    const key = isAboutPassage({ passage }) ? passage : type;
    const section = sections.get(key) ?? { type: key === type ? type : null, counts: {}, marks: [] };
    section.counts[type] = (section.counts[type] ?? 0) + marks.length;
    section.marks.push(...marks);
    sections.set(key, section);
  };
  if (questions) {
    for (const question of questions) add(question.questionType, question.passage, [Number(question.marks) || 1]);
  } else {
    for (const block of blocks) add(block.type, block.passage, Array(block.count).fill(block.marks));
  }
  return [...sections.values()].map(({ type, counts, marks }) => ({
    type,
    /** How many questions of each type it has. Only a passage has several types. */
    counts,
    count: marks.length,
    marks: sum(marks),
    /** Students may only choose between questions that count the same. */
    isEven: type !== null && marks.every((mark) => mark === marks[0]),
  }));
}

/** The average time for a question of each type that the assessment has. */
function getSecondsByType(blocks) {
  const totals = {};
  for (const { type, count, seconds } of blocks) {
    const total = (totals[type] ??= { count: 0, seconds: 0 });
    total.count += count;
    total.seconds += count * seconds;
  }
  return Object.fromEntries(
    Object.entries(totals).map(([type, total]) => [type, total.count > 0 ? total.seconds / total.count : 60])
  );
}

/** Sections, marks and duration of the paper. `attempts` says how many questions to answer, by type. */
export function getPaperFacts(assessment, questions, language, attempts = {}) {
  const blocks = (assessment?.question_blocks || []).map((block) => ({
    type: getQuestionType(block),
    passage: block.passage,
    count: Number(block.question_count ?? block.questionCount) || 0,
    marks: Number(block.positive_marks ?? block.positiveMarks ?? 1),
    seconds: Number(block.duration_per_question ?? block.durationPerQuestion ?? 60),
  }));
  const sections = getSections(blocks, questions);
  const chosen = sections.filter(({ type, count, isEven }) => isEven && attempts[type] < count);
  const secondsByType = getSecondsByType(blocks);
  const shares = Object.fromEntries(chosen.map(({ type, count }) => [type, attempts[type] / count]));
  const seconds =
    blocks.length > 0
      ? sum(
          sections.flatMap(({ type: section, counts }) =>
            Object.entries(counts).map(([type, count]) => count * (secondsByType[type] ?? 60) * (shares[section] ?? 1))
          )
        )
      : 0;
  const types = [...new Set(sections.flatMap(({ counts }) => Object.keys(counts)))];
  const bodies = new Set(types.map(getPaperBody));
  return {
    sections,
    /** Whether any question is answered on empty lines. */
    hasAnswerLines: bodies.has("lines"),
    hasLongAnswers: types.some((type) => findQuestionType(type)?.isLongText),
    /** The attempts that still fit the questions. */
    attempts: Object.fromEntries(chosen.map(({ type }) => [type, attempts[type]])),
    totalMarks: Number(sum(sections.map(({ type, marks }) => marks * (shares[type] ?? 1))).toFixed(2)),
    duration: seconds > 0 ? formatPaperDuration(seconds, language) : "",
    /** Whether an answer sheet would have any circles to fill in. */
    hasBubbles: bodies.has("choices") || bodies.has("true_false"),
  };
}

/** The settings as they apply together: some choices rule out others. */
export function resolveSettings(settings, facts) {
  const columns = settings.pageSize === "A5" ? 1 : settings.columns;
  return {
    ...settings,
    paperDuration: settings.paperDuration ?? facts.duration,
    totalMarks: settings.totalMarks ?? (facts.totalMarks > 0 ? String(facts.totalMarks) : ""),
    columns,
    sectionStart: columns === 1 && settings.sectionStart === "column" ? "continue" : settings.sectionStart,
    sectionAttempts: facts.attempts,
    includeAnswerSheet: settings.includeAnswerSheet && facts.hasBubbles,
  };
}

const REQUIRED = {
  instituteName: "requiredInstitute",
  teacherName: "requiredTeacher",
  subjectName: "requiredSubject",
  paperDate: "requiredDate",
  paperDuration: "requiredDuration",
};

/** Translation keys of what is missing, by field, in the order of the form. */
export function getSettingsErrors(settings) {
  const errors = Object.fromEntries(
    Object.entries(REQUIRED).filter(([name]) => !settings[name].trim())
  );
  if (!(Number(settings.totalMarks) > 0)) errors.totalMarks = "requiredMarks";
  return errors;
}

/** Whether the total typed for the paper is not what its questions add up to. */
export const hasOtherTotal = (settings, facts) =>
  facts.totalMarks > 0 && Number(settings.totalMarks) > 0 && Number(settings.totalMarks) !== facts.totalMarks;

/** The body of a print request, without the version and document to print. */
export function toPrintRequest(settings, questions, language, t) {
  const { logo, paperTime, totalMarks, watermark, watermarkText, ...rest } = settings;
  const printedWatermark = { custom: watermarkText.trim(), none: "" }[watermark] ?? t(`watermark_${watermark}`);
  return {
    ...rest,
    language,
    totalMarks: Number(Number(totalMarks).toFixed(2)),
    ...(paperTime && { paperTime }),
    ...(logo && { logo }),
    ...(printedWatermark && { watermark: printedWatermark }),
    questions,
  };
}
