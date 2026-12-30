import { alignMatchingRows, buildMatchingAnswerMap } from "../../utils/matchingColumns.js";
import { getQuestionType } from "../../utils/questionTypes.js";
import { formatQuestionType } from "../../utils/questionResult.js";

export const STORAGE_KEY = "gradewise_paper_settings";

export const OPTION_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

export const createDefaultOptions = () =>
  OPTION_LETTERS.slice(0, 4).map((letter) => `Option ${letter}`);

export const createBlankQuestion = (questionNumber) => ({
  questionNumber,
  questionText: "",
  questionType: "multiple_choice",
  options: createDefaultOptions(),
  marks: 1,
});

export const PAPER_QUESTION_TYPES = [
  { value: "multiple_choice", label: "Multiple Choice (MCQ)" },
  { value: "matching", label: "Matching (1-to-1 Pairs)" },
  { value: "short_answer", label: "Short Answer" },
  { value: "true_false", label: "True / False" },
  { value: "fill_in_the_blank", label: "Fill in the Blank" },
];

export const sanitizeTimeValue = (val) => {
  if (!val || typeof val !== "string") return "10:00";
  const trimmed = val.trim();
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(trimmed)) return trimmed;
  if (/^[0-9]:[0-5]\d$/.test(trimmed)) return `0${trimmed}`;
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([aApP][mM])?$/);
  if (match12) {
    let hours = parseInt(match12[1], 10);
    const minutes = match12[2];
    const ampm = match12[3]?.toUpperCase();
    if (ampm === "PM" && hours < 12) hours += 12;
    if (ampm === "AM" && hours === 12) hours = 0;
    return `${String(hours).padStart(2, "0")}:${minutes}`;
  }
  if (trimmed.includes("T")) {
    const timePart = trimmed.split("T")[1]?.slice(0, 5);
    if (/^([01]\d|2[0-3]):[0-5]\d$/.test(timePart)) return timePart;
  }
  return "10:00";
};

export const INITIAL_FORM = {
  instituteName: "",
  teacherName: "",
  subjectName: "",
  paperDate: "",
  paperTime: "10:00",
  paperDuration: "1 Hour 30 Mins",
  totalMarks: "",
  notes: "",
  pageSize: "A4",
  headerFontSize: 18,
  questionFontSize: 10,
  optionFontSize: 9,
  includeAnswerKey: true,
  includeStudentInfo: true,
  groupBySection: true,
  showMarksPerQuestion: true,
  showPageNumbers: true,
  shuffleQuestions: false,
  shuffleOptions: false,
  shortAnswerLines: 2,
};

export const PERSISTED_KEYS = new Set([
  "instituteName",
  "teacherName",
  "paperTime",
  "paperDuration",
  "pageSize",
  "headerFontSize",
  "questionFontSize",
  "optionFontSize",
  "includeAnswerKey",
  "includeStudentInfo",
  "groupBySection",
  "showMarksPerQuestion",
  "showPageNumbers",
  "shuffleQuestions",
  "shuffleOptions",
  "shortAnswerLines",
]);

export const INITIAL_NOTIFY = { isOpen: false, type: "info", title: "", message: "" };

export const INITIAL_ISSUE = {
  isOpen: false,
  title: "",
  message: "",
  details: "",
};

export function calculatePaperDefaults(targetAssessment) {
  const blocks = targetAssessment?.question_blocks || [];

  const derivedMarks =
    blocks.reduce(
      (sum, b) =>
        sum +
        Number(b.question_count || b.questionCount || 0) *
          Number(b.positive_marks ?? b.positiveMarks ?? 1),
      0
    ) || 0;

  const calculatedTotalMarks = derivedMarks > 0 ? derivedMarks : 100;

  const calculatedTotalSeconds =
    blocks.reduce(
      (sum, b) =>
        sum +
        Number(b.question_count || b.questionCount || 0) *
          Number(b.duration_per_question ?? b.durationPerQuestion ?? 60),
      0
    ) || 5400;

  const defaultHours = Math.floor(calculatedTotalSeconds / 3600);
  const defaultMins = Math.floor((calculatedTotalSeconds % 3600) / 60);
  const calculatedDurationStr =
    defaultHours > 0
      ? defaultMins > 0
        ? `${defaultHours} Hour${defaultHours > 1 ? "s" : ""} ${defaultMins} Mins`
        : `${defaultHours} Hour${defaultHours > 1 ? "s" : ""}`
      : `${defaultMins} Mins`;

  return { derivedMarks, calculatedTotalMarks, calculatedDurationStr };
}

/**
 * A matching question's rows for editing, or three blank ones when it has none.
 * Rows already being edited are kept as they are, blanks included.
 */
export function getEditableRows(question, language) {
  const { leftItems, rightItems } =
    question.leftItems?.length > 0 && question.rightItems?.length > 0
      ? question
      : alignMatchingRows(question, language);
  return {
    leftItems: leftItems.length > 0 ? leftItems : ["", "", ""],
    rightItems: rightItems.length > 0 ? rightItems : ["", "", ""],
  };
}

/** The rows to print: those filled in on both sides. */
export function getCompleteRows(question, language) {
  const { leftItems, rightItems } = getEditableRows(question, language);
  const pairs = leftItems
    .map((left, index) => [left.trim(), (rightItems[index] ?? "").trim()])
    .filter(([left, right]) => left && right);
  return { leftItems: pairs.map(([left]) => left), rightItems: pairs.map(([, right]) => right) };
}

/** A generated question's marks: its own, or those of the block it came from. */
function getLoadedMarks(question, questionType, assessment) {
  const block = assessment?.question_blocks?.find(
    (candidate) => (candidate.question_type || candidate.questionType) === questionType
  );
  return (
    Number(
      question.marks ??
        question.positive_marks ??
        question.positiveMarks ??
        block?.positive_marks ??
        block?.positiveMarks
    ) || 1
  );
}

export function normalizeLoadedQuestions(loaded, targetAssessment, selectedLanguage = "en") {
  return loaded.map((q, i) => {
    const questionType = getQuestionType(q) || "multiple_choice";
    if (questionType === "matching") {
      const { leftItems, rightItems } = alignMatchingRows(q, selectedLanguage);
      if (leftItems.length > 0 && rightItems.length > 0) {
        return {
          questionNumber: i + 1,
          questionText: String(q.question_text || q.questionText || `Question ${i + 1}`),
          questionType,
          leftItems,
          rightItems,
          correctAnswer: buildMatchingAnswerMap(leftItems, rightItems),
          marks: getLoadedMarks(q, questionType, targetAssessment),
        };
      }
    }

    let options = q.options;
    if (typeof options === "string") {
      try {
        options = JSON.parse(options);
      } catch {
        options = createDefaultOptions();
      }
    }
    if (Array.isArray(options)) {
      options = options.map((o) => (typeof o === "string" ? o : o?.text || String(o)));
    }
    return {
      questionNumber: i + 1,
      questionText: String(q.question_text || q.questionText || `Question ${i + 1}`),
      questionType,
      options: options || createDefaultOptions(),
      marks: getLoadedMarks(q, questionType, targetAssessment),
    };
  });
}

export function buildFallbackQuestions(targetAssessment) {
  const initialList = [];
  const blocks = targetAssessment?.question_blocks || [];
  if (blocks.length > 0) {
    let counter = 1;
    blocks.forEach((b) => {
      const count = Math.min(Number(b.question_count || b.questionCount || 1), 10);
      for (let j = 0; j < count; j++) {
        initialList.push({
          questionNumber: counter++,
          questionText: `Question ${initialList.length + 1} (${formatQuestionType(b.question_type || b.questionType)})`,
          questionType: b.question_type || b.questionType || "multiple_choice",
          ...((b.question_type || b.questionType) === "matching"
            ? { leftItems: ["", "", ""], rightItems: ["", "", ""], correctAnswer: "{}" }
            : { options: createDefaultOptions() }),
          marks: Number(b.positive_marks || b.positiveMarks || 1),
        });
      }
    });
  }

  return initialList.length > 0
    ? initialList
    : [createBlankQuestion(1)];
}

export function sanitizeSubmittedQuestions(activeQuestions, selectedLanguage = "en") {
  if (!Array.isArray(activeQuestions)) return [];
  return activeQuestions
    .map((q, i) => {
      const text = String(q?.questionText || q?.question_text || "").trim();
      if (!text) return null;
      const questionType = String(q?.questionType || q?.question_type || "");
      if (questionType === "matching") {
        const { leftItems, rightItems } = alignMatchingRows(q, selectedLanguage);
        if (leftItems.length > 0 && rightItems.length > 0) {
          return {
            questionNumber: Number(q?.questionNumber) || i + 1,
            questionText: text,
            questionType,
            leftItems,
            rightItems,
            correctAnswer:
              q?.correctAnswer ?? q?.correct_answer ?? buildMatchingAnswerMap(leftItems, rightItems),
            marks: Math.max(0.5, Number(q?.marks) || 1),
          };
        }
      }
      const opts = Array.isArray(q?.options)
        ? q.options
            .map((o) => (typeof o === "string" ? o : o?.text || String(o)))
            .filter((o) => o !== "")
        : undefined;
      return {
        questionNumber: Number(q?.questionNumber) || i + 1,
        questionText: text,
        ...(questionType ? { questionType } : {}),
        ...(opts && opts.length > 0 ? { options: opts } : {}),
        marks: Math.max(0.5, Number(q?.marks) || 1),
      };
    })
    .filter(Boolean);
}
