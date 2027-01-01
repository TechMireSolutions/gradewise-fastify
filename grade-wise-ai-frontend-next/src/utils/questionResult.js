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

function normalizeAnswerText(value) {
  return String(value ?? "")
    .trim()
    .replace(/\\"/g, '"')
    .replace(/^["'\s]+|["'\s]+$/g, "")
    .trim()
    .toLowerCase();
}

const TRUE_SYNONYMS = new Set([
  "true", "yes", "correct", "right", "ا", "درست", "صحیح", "صحيح", "صواب",
]);
const FALSE_SYNONYMS = new Set([
  "false", "no", "incorrect", "wrong", "ب", "غلط", "نادرست", "خطأ", "خاطئ",
]);

function answersMatch(correctAnswer, studentAnswer) {
  const correct = normalizeAnswerText(correctAnswer);
  const given = normalizeAnswerText(studentAnswer);
  if (!given) return false;
  if (correct === given) return true;
  if (TRUE_SYNONYMS.has(correct)) return TRUE_SYNONYMS.has(given);
  if (FALSE_SYNONYMS.has(correct)) return FALSE_SYNONYMS.has(given);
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

function parseMatchingPairs(value) {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    if (!parsed || typeof parsed !== "object") return [];
    const pairs = Array.isArray(parsed) ? parsed : Object.entries(parsed);
    return pairs.filter((pair) => Array.isArray(pair) && pair.length === 2);
  } catch {
    return [];
  }
}

/** How many pairs of a matching answer are right, or null for other types and empty answers. */
function countCorrectPairs({ questionType, correctAnswer, studentAnswer }) {
  if (questionType !== "matching") return null;
  const clean = (pairs) => new Map(pairs.map((pair) => pair.map((text) => String(text).trim().toLowerCase())));
  const correct = clean(parseMatchingPairs(correctAnswer));
  const given = clean(parseMatchingPairs(studentAnswer));
  if (correct.size === 0 || given.size === 0) return null;
  return { right: [...correct].filter(([left, match]) => given.get(left) === match).length, total: correct.size };
}

/** The answers to a question with several blanks, which are stored as a JSON list, or null. */
function parseBlanks(value) {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(parsed) ? parsed.map((part) => String(part ?? "")) : null;
  } catch {
    return null;
  }
}

/** The options to list. A matching question's are its stored columns, which the answers already show. */
const getReadableOptions = ({ questionType, options }) => (questionType === "matching" ? [] : options);

/**
 * An answer as a person should read it. Matching answers are stored as JSON pairs,
 * several blanks as a JSON list, and true/false ones as "true" or "false" whatever the exam's language.
 */
function getReadableAnswer({ questionType, options }, answer) {
  if (questionType === "matching") {
    const pairs = parseMatchingPairs(answer);
    if (pairs.length > 0) return pairs.map((pair) => pair.join(" - ")).join("\n");
  }
  if (questionType === "fill_in_the_blank") {
    const blanks = parseBlanks(answer);
    if (blanks) return blanks.some((blank) => blank.trim()) ? blanks.map((blank) => blank.trim() || "—").join(", ") : "";
  }
  if (questionType === "true_false") {
    const given = normalizeAnswerText(answer);
    const isTrue = TRUE_SYNONYMS.has(given);
    if (isTrue || FALSE_SYNONYMS.has(given)) {
      const synonyms = isTrue ? TRUE_SYNONYMS : FALSE_SYNONYMS;
      const optionInExamLanguage = options.find((option) => synonyms.has(normalizeAnswerText(option)));
      return String(optionInExamLanguage ?? (isTrue ? "True" : "False"));
    }
  }
  return String(answer ?? "");
}

/** Questions that students answer in their own words. */
const TYPED_ANSWER_TYPES = new Set(["short_answer", "fill_in_the_blank"]);

/** Results ready for a review list, in exam order: readable answers, `number`, `key`, `outcome`, `correctPairs` and `isTypedAnswer`. */
export function getReviewQuestions(results) {
  if (!Array.isArray(results)) return [];
  return results.map((raw, index) => {
    const question = normalizeQuestionResult(raw);
    return {
      ...question,
      key: question.questionId ?? index,
      number: index + 1,
      options: getReadableOptions(question),
      correctAnswer: getReadableAnswer(question, question.correctAnswer),
      studentAnswer: getReadableAnswer(question, question.studentAnswer),
      correctPairs: countCorrectPairs(question),
      isTypedAnswer: TYPED_ANSWER_TYPES.has(question.questionType),
      outcome: getAnswerOutcome(question.isCorrect, question.score, question.isPendingGrading),
    };
  });
}
