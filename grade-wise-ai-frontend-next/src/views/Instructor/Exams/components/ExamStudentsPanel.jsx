"use client";

import { useState } from "react";
import { FaUserGraduate, FaUsers } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, focusRing, tableHead, tableHeadCell } from "@/lib/ui.js";
import { enrollInExamApi, removeFromExamApi } from "@/features/exams/api.js";
import useExamActions from "@/hooks/useExamActions.js";
import { useExamStudents } from "@/hooks/useExams.js";
import { useInstituteClasses } from "@/hooks/useInstitutes.js";
import { checkbox } from "@/components/enrollment/PageCheckbox.jsx";
import { TableSkeleton } from "@/components/dashboard/shared/index.js";
import { Button, EmptyState, ErrorState } from "@/components/ui/index.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";
import { getSignInName } from "@/utils/signInName.js";
import ClassSelect from "../../Institutes/components/ClassSelect.jsx";

const describeEnrollment = ({ enrolled, unavailable }) =>
  [
    enrolled === 0 ? "Everyone takes these subjects already." : `${enrolled} ${enrolled === 1 ? "student" : "students"} added.`,
    unavailable > 0 && `${unavailable} could not be added.`,
  ]
    .filter(Boolean)
    .join(" ");

function AddClass({ exam, attempt, isBusy }) {
  const { classes } = useInstituteClasses(exam.instituteId);
  const [classId, setClassId] = useState("");
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        attempt(enrollInExamApi(exam.id, { classId: Number(classId) }), describeEnrollment);
      }}
    >
      <ClassSelect id="exam-class" label="Class" classes={classes} emptyLabel="Choose a class" value={classId} onChange={setClassId} />
      <Button type="submit" disabled={!classId} loading={isBusy}>
        <FaUsers aria-hidden="true" />
        Add class
      </Button>
    </form>
  );
}

/** Who takes which subject. A tick is saved at once. */
export default function ExamStudentsPanel({ exam }) {
  const { data: students, isError, error, isFetching, refetch } = useExamStudents(exam.id);
  const { isBusy, attempt } = useExamActions();
  /** Ticks that are on their way to the server, by "student-subject". */
  const [pending, setPending] = useState({});
  const { subjects, canManage } = exam;

  if (subjects.length === 0) {
    return <EmptyState icon={FaUserGraduate} title="Add a subject first" description="Then you can choose who takes it." />;
  }

  const toggle = async (student, subject, isTaken) => {
    const key = `${student.id}-${subject.id}`;
    const who = { studentIds: [student.id], subjectIds: [subject.id] };
    setPending((current) => ({ ...current, [key]: isTaken }));
    await attempt((isTaken ? enrollInExamApi : removeFromExamApi)(exam.id, who));
    setPending((current) => Object.fromEntries(Object.entries(current).filter(([name]) => name !== key)));
  };

  return (
    <>
      {canManage && (
        <div className="mb-6 space-y-3">
          {exam.instituteId && <AddClass exam={exam} attempt={attempt} isBusy={isBusy && Object.keys(pending).length === 0} />}
          <p className="max-w-prose text-sm text-muted-foreground text-pretty">
            {exam.instituteId ? "A class gets every subject. Take the tick away where a subject is optional. " : ""}
            To add single students, open a subject and choose Enroll. They then appear here for the other subjects too.
          </p>
        </div>
      )}
      {isError && !students ? (
        <ErrorState title="Could not load the students" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />
      ) : !students ? (
        <TableSkeleton rows={5} />
      ) : students.length === 0 ? (
        <EmptyState icon={FaUserGraduate} title="No students yet" description="Nobody takes this exam yet." />
      ) : (
        <div className={cn(card, "overflow-hidden")}>
          <div className={cn("overflow-x-auto", focusRing)} tabIndex={0} role="region" aria-label="Students and subjects">
            <table className="w-full border-collapse text-start">
              <thead>
                <tr className={tableHead}>
                  <th scope="col" className={tableHeadCell}>
                    Student
                  </th>
                  {subjects.map(({ id, title }) => (
                    <th key={id} scope="col" className={tableHeadCell}>
                      <bdi>{title}</bdi>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {students.map((student) => (
                  <tr key={student.id}>
                    <th scope="row" className="px-6 py-3 text-start text-sm font-medium text-foreground">
                      <bdi>{student.name}</bdi>
                      <span className="block text-xs font-normal text-muted-foreground">
                        {[getSignInName(student), student.className].filter(Boolean).join(", ")}
                      </span>
                    </th>
                    {subjects.map((subject) => {
                      const hasStarted = student.startedIds.includes(subject.id);
                      return (
                        <td key={subject.id} className="px-6 py-1">
                          <label className="inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                            <input
                              type="checkbox"
                              className={checkbox}
                              aria-label={`${student.name} takes ${subject.title}`}
                              checked={pending[`${student.id}-${subject.id}`] ?? student.subjectIds.includes(subject.id)}
                              disabled={!canManage || hasStarted}
                              onChange={(event) => toggle(student, subject, event.target.checked)}
                            />
                            {hasStarted && "Started"}
                          </label>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
