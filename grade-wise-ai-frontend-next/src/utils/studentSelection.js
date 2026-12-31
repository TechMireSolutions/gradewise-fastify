import { getSignInName } from "./signInName.js";

/**
 * Students ticked for enrollment, as a Map from id to student. It keeps students of other pages
 * and filters, so a change of either never loses a tick. Every function returns a new Map.
 */

/** The most students the backend enrolls in one request. */
export const MAX_SELECTED = 1000;

const getSelectable = (students) => students.filter((student) => !student.isEnrolled);

/** Adds students who are not enrolled yet, up to `MAX_SELECTED`. */
export function addStudents(selection, students) {
  const next = new Map(selection);
  for (const student of getSelectable(students)) {
    const { id, name } = student;
    if (next.size >= MAX_SELECTED && !next.has(id)) break;
    next.set(id, { id, name, signInName: getSignInName(student) });
  }
  return next;
}

export function removeStudents(selection, students) {
  const next = new Map(selection);
  for (const { id } of students) next.delete(id);
  return next;
}

export const toggleStudent = (selection, student) =>
  selection.has(student.id) ? removeStudents(selection, [student]) : addStudents(selection, [student]);

/** "all", "some" or "none" of the page's students that can be ticked. */
export function getPageState(selection, students) {
  const selectable = getSelectable(students);
  const ticked = selectable.filter(({ id }) => selection.has(id)).length;
  if (ticked === 0) return "none";
  return ticked === selectable.length ? "all" : "some";
}
