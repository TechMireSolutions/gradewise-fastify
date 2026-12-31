"use client";

import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CANDIDATES_KEY } from "@/features/assessments/api.js";
import { checkImportEmailsApi, importStudentsApi } from "@/features/students/api.js";
import useUnsavedChanges from "@/hooks/useUnsavedChanges.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import {
  checkStudents,
  countStudents,
  detectColumns,
  getCheckableEmails,
  hasProblem,
  isImportable,
  MAX_IMPORT_STUDENTS,
  normalizeRows,
  readStudents,
} from "@/utils/studentImport.js";

const NO_LIST = { rows: [], layout: null, students: [] };

/**
 * State of `StudentImport`: the list, what the server knows about its addresses, and the result.
 * Keep it above any tabs, so that leaving the tab loses neither the list nor the passwords.
 * With `assessmentId` the students are enrolled there. With `instituteId` they join that institute,
 * and the chosen class.
 */
export default function useStudentImport({ assessmentId, instituteId, onImported } = {}) {
  const queryClient = useQueryClient();
  const [list, setList] = useState(NO_LIST);
  const [statuses, setStatuses] = useState(() => new Map());
  const [signInMethod, setSignInMethod] = useState("invite");
  const [classId, setClassId] = useState("");
  /** "read" or "import" while that is going on, else null. */
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const [checkError, setCheckError] = useState(null);
  const [result, setResult] = useState(null);
  const [isSaved, setIsSaved] = useState(false);

  const students = useMemo(() => checkStudents(list.students, statuses), [list.students, statuses]);
  const importable = students.filter(isImportable);
  const step = result ? "result" : list.layout ? "check" : "add";
  const leaving = useUnsavedChanges(Boolean(result?.credentials.length) && !isSaved);

  const checkEmails = useCallback(async (emails) => {
    setCheckError(null);
    if (emails.length === 0) return;
    try {
      const { data } = await checkImportEmailsApi(emails, instituteId);
      setStatuses((known) => new Map([...known, ...data.data.map(({ email, status }) => [email, status])]));
    } catch (err) {
      setCheckError(getErrorMessage(err, "The list could not be checked."));
    }
  }, [instituteId]);

  const showStudents = (rows, layout) => {
    const found = readStudents(rows, layout);
    setList({ rows, layout, students: found });
    checkEmails(getCheckableEmails(found));
  };

  /** `read` returns or resolves to the rows of a file or of pasted text. */
  const addList = async (read) => {
    setBusy("read");
    setError(null);
    try {
      const rows = normalizeRows(await read());
      const layout = detectColumns(rows, { hasRollNumbers: Boolean(instituteId) });
      const count = rows.length - (layout.hasHeader ? 1 : 0);
      if (count < 1) throw new Error("No students were found. Check that the list has names and email addresses.");
      if (count > MAX_IMPORT_STUDENTS) {
        throw new Error(`This list has ${countStudents(count)}. Split it into lists of ${MAX_IMPORT_STUDENTS} or fewer.`);
      }
      showStudents(rows, layout);
    } catch (err) {
      setError(getErrorMessage(err, "The list could not be read."));
    } finally {
      setBusy(null);
    }
  };

  const changeStudents = (change) => setList((current) => ({ ...current, students: change(current.students) }));

  const editStudent = (key, changes) => {
    changeStudents((all) => all.map((student) => (student.key === key ? { ...student, ...changes } : student)));
    checkEmails(getCheckableEmails([changes]).filter((email) => !statuses.has(email)));
  };

  const startOver = () => {
    setList(NO_LIST);
    setStatuses(new Map());
    setResult(null);
    setIsSaved(false);
    setError(null);
    setCheckError(null);
  };

  const submit = async () => {
    setBusy("import");
    setError(null);
    try {
      const { data } = await importStudentsApi({
        students: importable.map(({ name, email, rollNumber }) => ({ name, email, ...(rollNumber && { rollNumber }) })),
        signInMethod,
        ...(assessmentId && { assessmentId: Number(assessmentId) }),
        ...(instituteId && { instituteId, ...(classId && { classId: Number(classId) }) }),
      });
      setResult({ ...data.data, isEnrolling: Boolean(assessmentId), signInMethod, skipped: students.filter(hasProblem) });
      queryClient.invalidateQueries({ queryKey: [CANDIDATES_KEY] });
      onImported?.();
    } catch (err) {
      setError(getErrorMessage(err, "The students could not be imported."));
      // The answer may have been lost after the accounts were made: show who exists now.
      checkEmails(getCheckableEmails(list.students));
    } finally {
      setBusy(null);
    }
  };

  return {
    step,
    isForInstitute: Boolean(instituteId),
    classId,
    setClassId,
    busy,
    error,
    rows: list.rows,
    layout: list.layout,
    students,
    importable,
    isChecking: !checkError && students.some(({ status }) => status === "checking"),
    checkError,
    retryCheck: () => checkEmails(getCheckableEmails(list.students)),
    signInMethod,
    setSignInMethod,
    addList,
    changeLayout: (changes) => showStudents(list.rows, { ...list.layout, ...changes }),
    editStudent,
    removeStudent: (key) => changeStudents((all) => all.filter((student) => student.key !== key)),
    submit,
    result,
    markSaved: () => setIsSaved(true),
    isSaved,
    startOver: () => leaving.guard(startOver),
    leaving,
  };
}
