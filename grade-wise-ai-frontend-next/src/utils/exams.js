import { joinLocalTime, splitLocalTime, toApiTime, toLocalTime } from "../views/Instructor/AssessmentManagement/utils/assessmentSchedule.js";
import { toCsv } from "./exportCsv.js";
import { getSignInName } from "./signInName.js";

/** Exams made of several assessments ("subjects"). No React here. */

/** The two times of the subject form, each as the text that `assessmentSchedule.js` reads. */
export const readSubjectTimes = (values) => ({
  opensAt: joinLocalTime({ date: values.opensAt, time: values["opensAt-time"] }),
  closesAt: joinLocalTime({ date: values.closesAt, time: values["closesAt-time"] }),
});

/** What the subject form starts with: a saved subject, or an empty one with the default pass mark. */
export function toSubjectForm(subject, defaultPassPercent) {
  const [opens, closes] = [subject?.opensAt, subject?.closesAt].map((time) => splitLocalTime(toLocalTime(time)));
  return {
    title: subject?.title ?? "",
    teacherId: subject ? String(subject.teacherId) : "",
    opensAt: opens.date,
    "opensAt-time": opens.time,
    closesAt: closes.date,
    "closesAt-time": closes.time,
    passPercent: subject ? String(subject.passPercent ?? "") : String(defaultPassPercent),
  };
}

export const toPassPercent = (text) => (text.trim() === "" ? null : Number(text));

/** The request for a subject form. Only an institute's exam has a teacher to choose. */
export function toSubjectRequest(values, { isShared }) {
  const { opensAt, closesAt } = readSubjectTimes(values);
  return {
    title: values.title.trim(),
    ...(isShared && { teacherId: Number(values.teacherId) }),
    opensAt: toApiTime(opensAt),
    closesAt: toApiTime(closesAt),
    passPercent: toPassPercent(values.passPercent),
  };
}

/** The assessments that may become a subject of this exam. */
export const getAddableAssessments = (assessments, exam) =>
  assessments.filter(
    (assessment) =>
      !assessment.exam_id &&
      assessment.can_manage !== false &&
      (assessment.institute_id ?? null) === exam.instituteId &&
      (exam.isShared || assessment.instructor_id === exam.ownerId)
  );

export function getReleaseBadge({ releaseMode, isReleased }) {
  if (releaseMode === "at_once") return { variant: "neutral", label: "Results shown at once" };
  return isReleased ? { variant: "success", label: "Results released" } : { variant: "warning", label: "Results not released" };
}

const count = (number, one, many) => `${number} ${number === 1 ? one : many}`;

/** What a release would show too early, or null. `results` may not have arrived yet. */
export function getReleaseWarning(results) {
  if (!results) return null;
  const parts = [
    results.unfinished > 0 && `${count(results.unfinished, "student has", "students have")} a subject that is still open.`,
    results.grading > 0 && `${count(results.grading, "student has", "students have")} answers that are still being graded.`,
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join(" ")} Their results will say "so far".` : null;
}

export const SUBJECT_STATES = {
  open: "Open",
  grading: "Being graded",
  done: "Done",
  submitted: "Submitted",
  not_submitted: "Not handed in",
  absent: "Absent",
};

/** "12 / 20" for a subject with marks, otherwise what happened. Marks that a teacher still has to confirm are not sent. */
export const describeSubjectResult = ({ state, score, totalMarks }) =>
  score != null && (state === "done" || state === "grading") ? `${score} / ${totalMarks}` : SUBJECT_STATES[state];

/** The same for the student's own list, with the verdict. Nothing about marks before the release. */
export function describeOwnSubject({ isReleased }, subject) {
  if (!isReleased) return SUBJECT_STATES[subject.state];
  return [
    describeSubjectResult(subject),
    subject.state === "grading" && subject.score != null && "still being graded",
    subject.isPassed != null && (subject.isPassed ? "passed" : `failed (pass mark ${subject.passPercent}%)`),
  ].filter(Boolean).join(", ");
}

export const describeVerdict = ({ isPassed, isFinal }) =>
  isPassed == null ? (isFinal ? "—" : "So far") : isPassed ? "Passed" : "Failed";

/** Best result first. Students without a result come last. */
export const sortByResult = (students) => [...students].sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1));

export function buildExamCsv({ subjects, students }) {
  const header = ["Name", "Email or sign-in name", "Class", ...subjects.map(({ title }) => title), "Total", "Out of", "Percent", "Rank in class", "Result"];
  const rows = sortByResult(students).map((student) => [
    student.name,
    getSignInName(student),
    student.className ?? "",
    ...subjects.map(({ id }) => {
      const own = student.subjects.find((subject) => subject.id === id);
      return own ? own.state === "absent" || own.score == null ? SUBJECT_STATES[own.state] : own.score : "Not taking it";
    }),
    student.score,
    student.totalMarks,
    student.percentage ?? "",
    student.rank ?? "",
    describeVerdict(student),
  ]);
  return toCsv([header, ...rows]);
}
