/** The result of an exam made of several subjects. No database here, so that every rule can be tested. */
import { computeAttemptPercentage, roundScore } from "../../utils/scores.js";

/**
 * - `open`: can still be taken, or is being taken
 * - `grading`: handed in, and some answers are not graded yet or await the teacher's review
 * - `done`: graded
 * - `not_submitted`: started, but never handed in
 * - `absent`: closed before the student started
 */
export type SubjectState = "open" | "grading" | "done" | "not_submitted" | "absent";

export interface Subject {
  id: number;
  title: string;
  passPercent: number | null;
  closesAt: Date | null;
  maxAttempts: number;
  /** False while its teacher has not written it: nobody can be absent from it. */
  isReady: boolean;
  /** The marks to earn, for students who have no exam of their own. */
  totalMarks: number;
}

/** What one student did in one subject. */
export interface SubjectWork {
  /** Their latest attempt that was handed in. */
  latest: {
    score: number;
    totalMarks: number;
    isGrading: boolean;
    /** Nobody is shown marks that a teacher still has to confirm, so they count nowhere yet. */
    isAwaitingReview: boolean;
  } | null;
  isRunning: boolean;
  attemptsUsed: number;
}

export interface SubjectResult {
  id: number;
  state: SubjectState;
  score: number | null;
  totalMarks: number | null;
  percentage: number | null;
  /** Null when there is no pass mark, or no final result yet. */
  isPassed: boolean | null;
}

export interface ExamResult {
  subjects: SubjectResult[];
  score: number;
  totalMarks: number;
  /** Null while no subject counts yet. */
  percentage: number | null;
  /** False while a subject is open or being graded: the figures are "so far". */
  isFinal: boolean;
  /** Passed in every subject that has a pass mark. Null until the result is final, or without pass marks. */
  isPassed: boolean | null;
}

function getState(subject: Subject, work: SubjectWork | undefined, now: Date): SubjectState {
  if (work?.latest) return work.latest.isGrading ? "grading" : "done";
  if (!subject.isReady || work?.isRunning) return "open";
  const attemptsUsed = work?.attemptsUsed ?? 0;
  const isClosed = subject.closesAt !== null && subject.closesAt <= now;
  if (!isClosed && attemptsUsed < subject.maxAttempts) return "open";
  return attemptsUsed > 0 ? "not_submitted" : "absent";
}

function judgeSubject(subject: Subject, work: SubjectWork | undefined, now: Date): SubjectResult {
  const { id, passPercent } = subject;
  const state = getState(subject, work, now);
  if (state === "open" || work?.latest?.isAwaitingReview) return { id, state, score: null, totalMarks: null, percentage: null, isPassed: null };
  const score = work?.latest?.score ?? 0;
  const totalMarks = work?.latest?.totalMarks ?? subject.totalMarks;
  const percentage = computeAttemptPercentage(score, totalMarks) ?? 0;
  const isPassed = passPercent === null || state === "grading" ? null : percentage >= passPercent;
  return { id, state, score, totalMarks, percentage, isPassed };
}

/** `subjects` are only those this student takes. Missing a subject counts as 0. */
export function computeExamResult(
  subjects: Subject[],
  workBySubject: ReadonlyMap<number, SubjectWork>,
  now = new Date()
): ExamResult {
  const results = subjects.map((subject) => judgeSubject(subject, workBySubject.get(subject.id), now));
  const sum = (field: "score" | "totalMarks") => roundScore(results.reduce((total, result) => total + (result[field] ?? 0), 0));
  const score = sum("score");
  const totalMarks = sum("totalMarks");
  const isRunning = subjects.some(({ id }) => workBySubject.get(id)?.isRunning);
  const isFinal = results.length > 0 && !isRunning && results.every(({ state }) => state !== "open" && state !== "grading");
  const verdicts = results.map(({ isPassed }) => isPassed).filter((isPassed) => isPassed !== null);
  return {
    subjects: results,
    score,
    totalMarks,
    percentage: computeAttemptPercentage(score, totalMarks),
    isFinal,
    isPassed: isFinal && verdicts.length > 0 ? verdicts.every(Boolean) : null,
  };
}

export function average(percentages: Array<number | null>): number | null {
  const known = percentages.filter((percentage) => percentage !== null);
  return known.length === 0 ? null : roundScore(known.reduce((sum, percentage) => sum + percentage, 0) / known.length);
}

export interface Standing {
  /** Equal results share a rank. Null without a result. */
  rank: number | null;
  /** How many of the class have a result. */
  rankedCount: number;
  classAverage: number | null;
}

/** Everyone's place in their own class. Students without a class are compared with each other. */
export function rankByClass<T extends { classId: number | null; percentage: number | null }>(
  students: T[]
): Array<T & Standing> {
  const classes = new Map<number | null, number[]>();
  for (const { classId, percentage } of students) {
    const known = classes.get(classId) ?? [];
    if (percentage !== null) known.push(percentage);
    classes.set(classId, known);
  }
  return students.map((student) => {
    const known = classes.get(student.classId) ?? [];
    const { percentage } = student;
    return {
      ...student,
      rank: percentage === null ? null : 1 + known.filter((other) => other > percentage).length,
      rankedCount: known.length,
      classAverage: average(known),
    };
  });
}
