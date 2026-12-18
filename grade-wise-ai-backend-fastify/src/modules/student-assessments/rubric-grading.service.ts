/**
 * Rubric-aware grading for open-ended answers.
 *
 * Grading uses the frozen rubricPoints and reference answer stored on the
 * generated question at generation time. All rubric-graded answers of one
 * submission are sent in a small number of batched AI calls. Any failure or
 * missing grade falls back to the existing deterministic evaluation, so a
 * provider problem never blocks a student's submission.
 */
import { generateContent, mapLanguageCode } from "../../ai/generate.js";
import type {
  GeneratedQuestion,
  RubricBreakdown,
  RubricCriterionResult,
  RubricCriterionStatus,
} from "../../db/schema.js";
import { normalizeRubricPoints } from "../assessments/question-generation.js";
import { evaluateAnswer } from "./student-evaluation.service.js";

/** Only these open-ended types are graded against a rubric. */
const RUBRIC_GRADED_TYPES = new Set(["short_answer", "fill_in_the_blank"]);
const RUBRIC_GRADING_BATCH_SIZE = 10;
const MAX_GRADED_ANSWER_CHARS = 2_000;
const MAX_FEEDBACK_CHARS = 1_200;
const MAX_COMMENT_CHARS = 400;

export interface RubricGradingItem {
  questionId: number;
  questionText: string;
  questionType: string;
  referenceAnswer: string;
  rubricPoints: string[];
  studentAnswer: string;
  maxScore: number;
}

export interface RubricGrade {
  questionId: number;
  awardedScore: number;
  criteria: RubricCriterionResult[];
  feedback?: string;
}

export interface ScoreAnswerResult {
  score: number;
  isCorrect: boolean;
  rubricBreakdown: RubricBreakdown | null;
}

/** True when a question has a frozen rubric and the student gave an answer. */
export function isRubricGradable(
  question: Pick<GeneratedQuestion, "questionType" | "rubricPoints">,
  studentAnswer: string | null | undefined
): boolean {
  if (!RUBRIC_GRADED_TYPES.has(question.questionType)) return false;
  if (!studentAnswer || studentAnswer.trim().length === 0) return false;
  return (normalizeRubricPoints(question.rubricPoints)?.length ?? 0) > 0;
}

export function buildRubricGradingItem(
  question: GeneratedQuestion,
  studentAnswer: string
): RubricGradingItem | null {
  if (!isRubricGradable(question, studentAnswer)) return null;
  const rubricPoints = normalizeRubricPoints(question.rubricPoints) ?? [];
  const maxScore = Number(question.positiveMarks ?? 1);
  return {
    questionId: question.id,
    questionText: question.questionText,
    questionType: question.questionType,
    referenceAnswer: question.correctAnswer,
    rubricPoints,
    studentAnswer: studentAnswer.slice(0, MAX_GRADED_ANSWER_CHARS),
    maxScore: Number.isFinite(maxScore) && maxScore > 0 ? maxScore : 1,
  };
}

export function collectRubricGradingItems(
  questions: GeneratedQuestion[],
  answers: Map<number, string>
): RubricGradingItem[] {
  const items: RubricGradingItem[] = [];
  for (const question of questions) {
    const answer = answers.get(question.id);
    if (answer === undefined) continue;
    const item = buildRubricGradingItem(question, answer);
    if (item) items.push(item);
  }
  return items;
}

export function buildRubricGradingPrompt(
  items: RubricGradingItem[],
  language: string
): string {
  const languageLabel = mapLanguageCode(language);
  const blocks = items
    .map((item) => {
      const rubric = item.rubricPoints.map((point) => `- ${point}`).join("\n");
      return `=== QUESTION ${item.questionId} ===
Type: ${item.questionType}
Max score: ${item.maxScore}
Question: ${item.questionText}
Reference answer: ${item.referenceAnswer}
Frozen rubric:
${rubric}
Student answer:
${item.studentAnswer}`;
    })
    .join("\n\n");

  const ids = items.map((item) => item.questionId).join(", ");

  return `You are an exam grader. Grade each student answer using ONLY the frozen rubric and reference answer provided below. Never add, remove, or rewrite rubric criteria, and never regenerate the question or rubric.

For each question:
- award a score from 0 to its Max score (partial credit is allowed);
- mark every frozen rubric criterion as "met", "partial", or "missed";
- reuse each rubric criterion text exactly as written;
- give a short comment for each criterion and concise overall feedback.
Write comments and feedback in ${languageLabel}.

Return ONLY valid JSON (no markdown, no commentary) in this exact shape:
{
  "grades": [
    {
      "questionId": 123,
      "awardedScore": 2.5,
      "criteria": [
        { "criterion": "Mentions Y", "status": "met", "comment": "..." }
      ],
      "feedback": "..."
    }
  ]
}

Rules:
- Return exactly one grade for each questionId: ${ids}.
- Include every frozen rubric criterion for that question, in the same order.
- awardedScore must be a number between 0 and the question's Max score.
- Do not include any text outside the JSON.

${blocks}`;
}

function extractGradeEntries(raw: string): Array<Record<string, unknown>> {
  if (!raw || typeof raw !== "string") return [];
  const cleaned = raw.replace(/```(?:json)?/gi, "").trim();
  const tryParse = (text: string): unknown => {
    try {
      return JSON.parse(text);
    } catch {
      return undefined;
    }
  };

  let parsed = tryParse(cleaned);
  if (parsed === undefined) {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) parsed = tryParse(cleaned.slice(start, end + 1));
  }
  if (parsed === undefined) {
    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");
    if (start >= 0 && end > start) parsed = tryParse(cleaned.slice(start, end + 1));
  }

  const candidates: unknown[] = [];
  if (Array.isArray(parsed)) {
    candidates.push(...parsed);
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    const list = obj["grades"] ?? obj["results"];
    if (Array.isArray(list)) candidates.push(...list);
    else if ("questionId" in obj || "question_id" in obj) candidates.push(obj);
  }

  return candidates.filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === "object" && !Array.isArray(item)
  );
}

function cleanText(value: unknown, maxChars: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, maxChars);
}

function normalizeCriterionKey(value: string): string {
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

function normalizeCriterionStatus(value: unknown): RubricCriterionStatus {
  if (value === true) return "met";
  if (value === false) return "missed";
  if (typeof value !== "string") return "missed";
  const normalized = value.trim().toLowerCase();
  if (
    ["no", "missed", "not met", "unmet", "incorrect", "wrong"].includes(normalized)
  ) {
    return "missed";
  }
  if (normalized.includes("partial")) {
    return "partial";
  }
  if (
    ["met", "yes", "full", "correct", "complete", "completed"].includes(normalized) ||
    normalized.startsWith("yes")
  ) {
    return "met";
  }
  return "missed";
}

function roundScore(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Parses a batched grading response. Criteria are rebuilt in the exact order
 * of the frozen rubric: omitted criteria become "missed" and invented
 * criteria are dropped. Invalid/out-of-range scores invalidate that grade.
 */
export function parseRubricGradingResponse(
  raw: string,
  items: RubricGradingItem[]
): Map<number, RubricGrade> {
  const grades = new Map<number, RubricGrade>();
  const itemById = new Map(items.map((item) => [item.questionId, item]));

  for (const entry of extractGradeEntries(raw)) {
    const rawId = entry["questionId"] ?? entry["question_id"];
    const questionId = typeof rawId === "number" ? rawId : Number(rawId);
    if (!Number.isInteger(questionId)) continue;
    const item = itemById.get(questionId);
    if (!item || grades.has(questionId)) continue;

    const rawScore = entry["awardedScore"] ?? entry["awarded_score"] ?? entry["score"];
    const awardedScore = typeof rawScore === "number" ? rawScore : Number(rawScore);
    if (!Number.isFinite(awardedScore)) continue;
    const clampedScore = roundScore(Math.max(0, Math.min(item.maxScore, awardedScore)));

    const rawCriteria = Array.isArray(entry["criteria"]) ? entry["criteria"] : [];
    const criteriaByKey = new Map<string, Record<string, unknown>>();
    for (const rawCriterion of rawCriteria) {
      if (!rawCriterion || typeof rawCriterion !== "object" || Array.isArray(rawCriterion)) {
        continue;
      }
      const criterionRecord = rawCriterion as Record<string, unknown>;
      const criterionText = cleanText(
        criterionRecord["criterion"] ?? criterionRecord["text"] ?? criterionRecord["point"],
        400
      );
      if (!criterionText) continue;
      const key = normalizeCriterionKey(criterionText);
      if (!criteriaByKey.has(key)) criteriaByKey.set(key, criterionRecord);
    }

    const criteria: RubricCriterionResult[] = item.rubricPoints.map((rubricPoint) => {
      const matched = criteriaByKey.get(normalizeCriterionKey(rubricPoint));
      if (!matched) return { criterion: rubricPoint, status: "missed" };
      const status = normalizeCriterionStatus(matched["status"] ?? matched["met"]);
      const comment = cleanText(matched["comment"], MAX_COMMENT_CHARS);
      return {
        criterion: rubricPoint,
        status,
        ...(comment ? { comment } : {}),
      };
    });

    const feedback = cleanText(entry["feedback"], MAX_FEEDBACK_CHARS);
    grades.set(questionId, {
      questionId,
      awardedScore: clampedScore,
      criteria,
      ...(feedback ? { feedback } : {}),
    });
  }

  return grades;
}

/**
 * Grades all supplied open-ended answers in batches of 10. Never throws: a
 * failed or unparsable batch simply yields no grades for its items, which
 * makes the caller fall back to deterministic evaluation for those answers.
 */
export async function gradeRubricAnswers(
  items: RubricGradingItem[],
  language: string
): Promise<Map<number, RubricGrade>> {
  const grades = new Map<number, RubricGrade>();
  if (items.length === 0) return grades;

  for (let start = 0; start < items.length; start += RUBRIC_GRADING_BATCH_SIZE) {
    const batch = items.slice(start, start + RUBRIC_GRADING_BATCH_SIZE);
    try {
      const raw = await generateContent(buildRubricGradingPrompt(batch, language), {
        maxOutputTokens: 4_096,
        temperature: 0.1,
      });
      const parsed = parseRubricGradingResponse(raw, batch);
      for (const [questionId, grade] of parsed) grades.set(questionId, grade);
    } catch (err) {
      console.warn(
        `[RubricGrading] Batch ${Math.floor(start / RUBRIC_GRADING_BATCH_SIZE) + 1} (${batch.length} answers) failed:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  return grades;
}

function positiveScore(question: Pick<GeneratedQuestion, "positiveMarks">): number {
  const value = Number(question.positiveMarks ?? 1);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

/**
 * Scores one answer. Rubric-graded open-ended answers use partial credit with
 * no negative marking; everything else keeps the existing exact-match rules.
 */
export function scoreAnswer(
  question: Pick<
    GeneratedQuestion,
    "questionType" | "correctAnswer" | "positiveMarks" | "negativeMarks" | "rubricPoints"
  >,
  answer: string,
  rubricGrade?: RubricGrade
): ScoreAnswerResult {
  const maxScore = positiveScore(question);
  const rubricPoints = normalizeRubricPoints(question.rubricPoints) ?? [];
  const canUseRubric =
    Boolean(rubricGrade) &&
    RUBRIC_GRADED_TYPES.has(question.questionType) &&
    rubricPoints.length > 0;

  if (rubricGrade && canUseRubric) {
    const awardedScore = roundScore(
      Math.max(0, Math.min(maxScore, rubricGrade.awardedScore))
    );
    return {
      score: awardedScore,
      isCorrect: awardedScore >= maxScore - 0.005,
      rubricBreakdown: {
        awardedScore,
        maxScore,
        criteria: rubricGrade.criteria,
        ...(rubricGrade.feedback ? { feedback: rubricGrade.feedback } : {}),
      },
    };
  }

  const isCorrect = evaluateAnswer(
    question as Pick<GeneratedQuestion, "questionType" | "correctAnswer">,
    answer
  );
  const negativeMarks = Math.abs(Number(question.negativeMarks ?? 0));
  const score = isCorrect
    ? maxScore
    : answer.trim()
      ? -negativeMarks
      : 0;

  return { score, isCorrect, rubricBreakdown: null };
}
