"use client";

import { addSubjectApi, updateSubjectApi } from "@/features/exams/api.js";
import useExamActions from "@/hooks/useExamActions.js";
import { useInstituteStaff } from "@/hooks/useInstitutes.js";
import { FormDialog } from "@/components/ui/index.js";
import { subjectSchema } from "@/schemas/examSchemas.js";
import usePublicSettings from "@/hooks/usePublicSettings.js";
import { toSubjectForm, toSubjectRequest } from "@/utils/exams.js";
import { INSTITUTE_ROLE_LABELS } from "@/utils/institutes.js";

export const PASS_FIELD = {
  name: "passPercent",
  label: "Pass mark in percent",
  type: "number",
  inputMode: "numeric",
  min: 0,
  max: 100,
  hint: "Leave it empty when there is no pass or fail in this subject.",
};

const TIME_FIELDS = [
  { name: "opensAt", label: "Opening date", type: "date", isHalf: true },
  { name: "opensAt-time", label: "Opening time", type: "time", isHalf: true },
  { name: "closesAt", label: "Closing date", type: "date", isHalf: true },
  { name: "closesAt-time", label: "Closing time", type: "time", isHalf: true },
];

/** Only an institute's exam has teachers to choose from. */
function TeacherLoader({ exam, children }) {
  const { data, isError } = useInstituteStaff(exam.instituteId);
  const staff = data?.staff ?? [];
  return children([
    { value: "", label: isError ? "The teachers could not be loaded" : data ? "Choose a teacher" : "Loading teachers..." },
    ...staff.map(({ id, name, role }) => ({ value: String(id), label: `${name} (${INSTITUTE_ROLE_LABELS[role]})` })),
  ]);
}

/** Adds a subject, or changes the given one. */
export default function SubjectDialog({ exam, subject, onClose }) {
  const { save } = useExamActions();
  const { isShared } = exam;
  // The schema asks for a teacher only when the form has one to choose.
  const { teacherId, ...ownValues } = toSubjectForm(subject, usePublicSettings().exams.passPercent);

  const render = (teachers) => (
    <FormDialog
      title={subject ? "Edit subject" : "Add subject"}
      subtitle={subject || !isShared ? undefined : "Everyone who takes the exam gets this subject. You can change that under Students."}
      fields={[
        { name: "title", label: "Subject", placeholder: "e.g., Biology", dir: "auto", autoFocus: true },
        ...(isShared ? [{ name: "teacherId", label: "Teacher who writes the questions", options: teachers }] : []),
        ...TIME_FIELDS,
        PASS_FIELD,
      ]}
      schema={subjectSchema}
      initialValues={isShared ? { ...ownValues, teacherId } : ownValues}
      submitLabel={subject ? "Save" : "Add subject"}
      onSubmit={async (values) => {
        const request = toSubjectRequest(values, exam);
        await save(
          subject ? updateSubjectApi(exam.id, subject.id, request) : addSubjectApi(exam.id, request),
          subject ? "Subject saved." : "Subject added."
        );
        onClose();
      }}
      onClose={onClose}
    />
  );
  return isShared ? <TeacherLoader exam={exam}>{render}</TeacherLoader> : render();
}
