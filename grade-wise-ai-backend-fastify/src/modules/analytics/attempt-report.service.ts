/** The details on top of one student's result report: the assessment, the student and the result. */
import { and, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import {
  assessments,
  enrollments,
  exams,
  instituteClasses,
  instituteMembers,
  institutes,
  users,
  type AssessmentAttempt,
} from "../../db/schema.js";
import { computeAttemptPercentage, roundScore } from "../../utils/scores.js";
import { signInNameColumn } from "../auth/sign-in-name.js";
import { rankByClass } from "../exams/exam-result.js";
import { latestResults, percentageOf } from "./results.js";
import { isStudentAttempt } from "./shared.js";

export interface AnsweredQuestion {
  positiveMarks: string | number | null;
  /** Null when nothing was handed in for the question. */
  studentAnswer: string | null;
  /** Null while it is being graded, and when nothing was handed in. */
  isCorrect: boolean | null;
  score: string | number | null;
}

/** Questions with several blanks store their answer as a list. */
function isBlank(answer: string | null): boolean {
  const text = answer?.trim() ?? "";
  if (!text.startsWith("[")) return text === "";
  try {
    const parts: unknown = JSON.parse(text);
    return Array.isArray(parts) && parts.every((part) => String(part ?? "").trim() === "");
  } catch {
    return false;
  }
}

/** How the marks came about. `marksEarned` less `marksLost` is the score, which never goes below 0. */
export function summarizeAnswers(questions: AnsweredQuestion[]) {
  const counts = { correct: 0, partial: 0, wrong: 0, blank: 0, grading: 0 };
  let marksEarned = 0;
  let marksLost = 0;
  let totalMarks = 0;
  for (const { positiveMarks, studentAnswer, isCorrect, score } of questions) {
    const marks = Number(score ?? 0);
    totalMarks += Number(positiveMarks ?? 1);
    if (marks > 0) marksEarned += marks;
    else marksLost -= marks;
    if (isCorrect) counts.correct++;
    else if (isCorrect === null && studentAnswer !== null) counts.grading++;
    // Before blank: a teacher may give marks for an empty answer.
    else if (marks > 0) counts.partial++;
    else if (isBlank(studentAnswer)) counts.blank++;
    else counts.wrong++;
  }
  return {
    questions: questions.length,
    ...counts,
    marksEarned: roundScore(marksEarned),
    marksLost: roundScore(marksLost),
    totalMarks: roundScore(totalMarks),
  };
}

/**
 * A student's place in their class, or among everyone when there are no classes. Null without a final
 * result, and when there is nobody to compare with.
 */
export function compareWithClass(
  results: Array<{ studentId: number; classId: number | null; percentage: number | null }>,
  studentId: number
) {
  const own = rankByClass(results).find((result) => result.studentId === studentId);
  if (!own || own.rank === null || own.rankedCount < 2) return null;
  const { rank, rankedCount, classAverage, classId } = own;
  const highest = Math.max(
    ...results.flatMap((result) => (result.classId === classId && result.percentage !== null ? [result.percentage] : []))
  );
  return { rank, rankedCount, classAverage, highest };
}

async function loadComparison({ assessmentId, studentId, isStaff }: AssessmentAttempt) {
  if (isStaff) return null;
  const results = latestResults(and(eq(assessments.id, assessmentId), isStudentAttempt));
  const rows = await db
    .select({ studentId: results.studentId, classId: results.classId, percentage: percentageOf(results) })
    .from(results);
  return compareWithClass(rows, studentId);
}

/**
 * `withComparison` adds the rank, the class average and the highest mark. It is for staff only: never
 * use it in a reply to the student.
 */
export async function getAttemptReport(
  attempt: AssessmentAttempt,
  questions: AnsweredQuestion[],
  { withComparison }: { withComparison: boolean }
) {
  const { assessmentId, studentId, startedAt, completedAt } = attempt;
  const [[assessment], [student], comparison] = await Promise.all([
    db
      .select({
        title: assessments.title,
        examTitle: exams.title,
        teacherName: users.name,
        instituteName: institutes.name,
        passPercent: assessments.passPercent,
      })
      .from(assessments)
      .innerJoin(users, eq(users.id, assessments.instructorId))
      .leftJoin(institutes, eq(institutes.id, assessments.instituteId))
      .leftJoin(exams, eq(exams.id, assessments.examId))
      .where(eq(assessments.id, assessmentId))
      .limit(1),
    db
      .select({
        name: users.name,
        signInName: signInNameColumn,
        className: instituteClasses.name,
        rollNumber: instituteMembers.rollNumber,
      })
      .from(users)
      .innerJoin(assessments, eq(assessments.id, assessmentId))
      .leftJoin(enrollments, and(eq(enrollments.assessmentId, assessmentId), eq(enrollments.studentId, users.id)))
      .leftJoin(instituteClasses, eq(instituteClasses.id, enrollments.classId))
      .leftJoin(
        instituteMembers,
        and(eq(instituteMembers.instituteId, assessments.instituteId), eq(instituteMembers.userId, users.id))
      )
      .where(eq(users.id, studentId))
      .limit(1),
    withComparison ? loadComparison(attempt) : null,
  ]);

  const summary = summarizeAnswers(questions);
  const score = roundScore(attempt.score);
  const percentage = computeAttemptPercentage(score, summary.totalMarks);
  const passPercent = assessment?.passPercent ?? null;
  return {
    assessment: assessment ?? null,
    student: student ?? null,
    result: {
      ...summary,
      score,
      percentage,
      isPassed: passPercent === null || percentage === null || summary.grading > 0 ? null : percentage >= passPercent,
      startedAt,
      completedAt,
    },
    ...(withComparison && { comparison }),
  };
}
