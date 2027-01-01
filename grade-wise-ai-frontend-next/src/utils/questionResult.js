import { findQuestionType } from "../config/questionTypes/index.js";
import { countWords } from "./countWords.js";
import { FALSE_WORDS, TRUE_WORDS, normalizeAnswerText } from "./answerText.js";

/**
 * Normalizes question/answer payloads from the backend (camelCase) and any
 * legacy snake_case shapes into one view-model used by review components.
 */

function pick(raw, ...keys) {
  for (const key of keys) {
    if (raw[key] !== undefined && raw[key] !== null) return raw[key];
  }
  return undefined;
}

function answersMatch(correctAnswer, studentAnswer) {
  const correct = normalizeAnswerText(correctAnswer);
  const given = normalizeAnswerText(studentAnswer);
  if (!given) return false;
  if (correct === given) return true;
  if (TRUE_WORDS.has(correct)) return TRUE_WORDS.has(given);
  if (FALSE_WORDS.has(correct)) return FALSE_WORDS.has(given);
  return false;
}

export function normalizeRubricStatus(value) {
  if (value === true) return "met";
  if (value === false) return "missed";
  if (typeof value !== "string") return "unknown";
  const normalized = value.trim().toLowerCase();
  if (["met", "yes", "full", "correct", "complete", "completed"].includes(normalized)) {
    return "met";
  }
  if (normalized.includes("partial")) return "partial";
  if (["missed", "no", "not met", "unmet", "incorrect", "wrong"].includes(normalized)) {
    return "missed";
  }
  return "unknown";
}

export function getRubricStatusMeta(status) {
  switch (normalizeRubricStatus(status)) {
    case "met":
      return { label: "Met", variant: "success" };
    case "partial":
      return { label: "Partial", variant: "warning" };
    case "missed":
      return { label: "Missed", variant: "danger" };
    default:
      return { label: "Not graded", variant: "neutral" };
  }
}

export function normalizeRubricBreakdown(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const rawCriteria = Array.isArray(value.criteria) ? value.criteria : [];
  const criteria = rawCriteria
    .filter((criterion) => criterion && typeof criterion === "object" && !Array.isArray(criterion))
    .map((criterion) => ({
      criterion: String(criterion.criterion ?? criterion.text ?? "").trim(),
      status: normalizeRubricStatus(criterion.status ?? criterion.met),
      comment:
        typeof criterion.comment === "string" && criterion.comment.trim()
          ? criterion.comment.trim()
          : "",
      key: criterion.key ?? null,
      description: String(criterion.description ?? "").trim(),
      marks: Number.isFinite(criterion.marks) ? criterion.marks : null,
      maxMarks: Number.isFinite(criterion.maxMarks) ? criterion.maxMarks : null,
    }))
    .filter((criterion) => criterion.criterion.length > 0);

  const awardedScore = Number(pick(value, "awardedScore", "awarded_score") ?? 0);
  const maxScore = Number(pick(value, "maxScore", "max_score") ?? 0);
  const feedback = typeof value.feedback === "string" ? value.feedback.trim() : "";

  if (criteria.length === 0 && !feedback && !Number.isFinite(awardedScore)) return null;

  return {
    awardedScore: Number.isFinite(awardedScore) ? awardedScore : 0,
    maxScore: Number.isFinite(maxScore) ? maxScore : 0,
    criteria,
    feedback,
  };
}

export function formatScore(awarded, max) {
  const safeAwarded = Number.isFinite(Number(awarded)) ? Number(awarded) : 0;
  const safeMax = Number.isFinite(Number(max)) && Number(max) > 0 ? Number(max) : 0;
  const format = (value) =>
    Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, "");
  return safeMax > 0 ? `${format(safeAwarded)} / ${format(safeMax)}` : format(safeAwarded);
}

export function formatQuestionType(rawType) {
  return String(rawType || "").replace(/_/g, " ").trim();
}

export function getAnswerOutcome(isCorrect, score, isPendingGrading = false) {
  if (isPendingGrading) return { label: "Awaiting grading", variant: "neutral" };
  if (isCorrect) return { label: "Correct", variant: "success" };
  if (Number(score) > 0) return { label: "Partial", variant: "warning" };
  return { label: "Incorrect", variant: "danger" };
}

export function normalizeQuestionResult(raw = {}) {
  const rawIsCorrect = pick(raw, "isCorrect", "is_correct");
  const correctAnswer = pick(raw, "correctAnswer", "correct_answer");
  const studentAnswer = pick(raw, "studentAnswer", "student_answer");
  const rawScore = pick(raw, "score");
  const rawMaxScore = pick(raw, "maxScore", "max_score", "positiveMarks", "positive_marks");
  const score = Number(rawScore ?? 0);
  const maxScore = Number(rawMaxScore ?? 1);

  const rubricPointsRaw = pick(raw, "rubricPoints", "rubric_points");
  const rubricPoints = Array.isArray(rubricPointsRaw)
    ? rubricPointsRaw.filter((point) => typeof point === "string" && point.trim())
    : [];

  const questionOrderRaw = pick(raw, "questionOrder", "question_order");
  const questionOrder = Number(questionOrderRaw ?? 0);

  let options = [];
  if (Array.isArray(raw.options)) {
    options = raw.options;
  } else if (typeof raw.options === "string") {
    try {
      const parsed = JSON.parse(raw.options);
      if (Array.isArray(parsed)) options = parsed;
    } catch {
      options = [];
    }
  }

  return {
    questionId: pick(raw, "questionId", "question_id") ?? null,
    questionOrder: Number.isFinite(questionOrder) ? questionOrder : 0,
    questionText: String(pick(raw, "questionText", "question_text", "question") ?? ""),
    questionType: String(pick(raw, "questionType", "question_type") ?? ""),
    options,
    correctAnswer: correctAnswer ?? "",
    studentAnswer: studentAnswer ?? null,
    isCorrect:
      typeof rawIsCorrect === "boolean"
        ? rawIsCorrect
        : answersMatch(correctAnswer, studentAnswer),
    // The backend stores null (not false) when AI grading has not finished.
    isPendingGrading:
      (raw.isCorrect === null || raw.is_correct === null) &&
      String(studentAnswer ?? "").trim() !== "",
    score: Number.isFinite(score) ? score : 0,
    wordLimit: Number(pick(raw, "wordLimit", "word_limit")) || null,
    passage: raw.passage ?? null,
    maxScore: Number.isFinite(maxScore) && maxScore > 0 ? maxScore : 1,
    rubricPoints,
    rubricBreakdown: normalizeRubricBreakdown(pick(raw, "rubricBreakdown", "rubric_breakdown")),
    /** `{ reason }` once a teacher has changed the mark. */
    teacherMark: raw.teacherMark ?? null,
    // Only staff get these two: the changes, newest first, and what each criterion can earn.
    markChanges: raw.markChanges ?? [],
    criteriaToMark: raw.criteriaToMark ?? [],
  };
}

/** How much of an answer is right, as `{ count, text, label }`, for the types that count it. */
function describeRightParts(type, correctAnswer, studentAnswer) {
  const counted = type?.countRight?.(correctAnswer, studentAnswer);
  if (!counted) return null;
  const { right, total, wrong = 0 } = counted;
  const { text, label = null } = type.rightParts;
  return { count: `${right} / ${total}`, text: `${right} of ${total} ${text}${wrong > 0 ? `, and ${wrong} wrong` : ""}`, label };
}

/** How long an answer with a word limit is, and whether all of it was marked. */
function describeLength({ wordLimit, studentAnswer }) {
  if (!wordLimit) return null;
  const count = countWords(studentAnswer);
  return count > wordLimit ? `${count} words. Only the first ${wordLimit} are marked.` : `${count} of ${wordLimit} words`;
}

/**
 * Results ready for a review list, in exam order: readable answers, `number`, `key`, `outcome`, `rightParts`,
 * `lengthNote`, `isTypedAnswer` and `isLongText`. The first question about each of `passages` has it as
 * `newPassage`.
 */
export function getReviewQuestions(results, passages = []) {
  if (!Array.isArray(results)) return [];
  return results.map((raw, index) => {
    const question = normalizeQuestionResult(raw);
    const { options, correctAnswer, studentAnswer } = question;
    const type = findQuestionType(question.questionType);
    const toReadable = (answer) => type?.toReadable?.(answer, options) ?? String(answer ?? "");
    return {
      ...question,
      key: question.questionId ?? index,
      number: index + 1,
      newPassage:
        question.passage === (results[index - 1]?.passage ?? null) ? null : (passages.find(({ position }) => position === question.passage) ?? null),
      options: type?.hidesOptions ? [] : options,
      correctAnswer: toReadable(correctAnswer),
      studentAnswer: toReadable(studentAnswer),
      rightParts: describeRightParts(type, correctAnswer, studentAnswer),
      lengthNote: describeLength(question),
      isTypedAnswer: Boolean(type?.isTypedAnswer),
      isLongText: Boolean(type?.isLongText),
      outcome: getAnswerOutcome(question.isCorrect, question.score, question.isPendingGrading),
    };
  });
}
