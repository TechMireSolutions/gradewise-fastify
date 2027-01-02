import { formatDateTime } from "@/utils/formatDate.js";
import { getSource } from "@/utils/studentAssessments.js";

/** What the student's lists say about an exam. `entry` is one from `groupExams`. */

const BADGES = {
  running: { variant: "warning", label: "In progress" },
  done: { variant: "success", label: "Completed" },
  open: { variant: "info", label: "Open now" },
  upcoming: { variant: "neutral", label: "Not open yet" },
  unready: { variant: "neutral", label: "Not open yet" },
  closed: { variant: "neutral", label: "Closed" },
};

export const getExamBadge = (status) => BADGES[status];

export const getExamTitle = (exam) => exam.title || "Untitled Assessment";

/** The exam that a subject belongs to, and whose it is. */
export const listExamOwners = (exam) => [exam.examTitle, getSource(exam).label].filter(Boolean).join(", ");

/** The one time that matters now, or null. */
export function describeExamTime({ status, windowState, isLocked, exam: { opensAt, closesAt } }) {
  // An exam that was begun has its own clock.
  if (status === "running" || (isLocked && windowState !== "closed")) return null;
  if (windowState === "upcoming") {
    return [`Opens ${formatDateTime(opensAt)}`, closesAt && `closes ${formatDateTime(closesAt)}`].filter(Boolean).join(", ");
  }
  if (!closesAt) return null;
  return windowState === "closed" ? `Closed ${formatDateTime(closesAt)}` : `Closes ${formatDateTime(closesAt)}`;
}
