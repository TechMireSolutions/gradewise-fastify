"use client";

import { useQuery } from "@tanstack/react-query";
import { SCOPED_ASSESSMENTS_KEY, fetchScopedAssessmentsApi } from "@/features/assessments/api.js";
import useAuthStore from "@/features/auth/store.js";
import { addSubjectApi } from "@/features/exams/api.js";
import useExamActions from "@/hooks/useExamActions.js";
import { FormDialog } from "@/components/ui/index.js";
import { existingSubjectSchema } from "@/schemas/examSchemas.js";
import { getAddableAssessments, toPassPercent } from "@/utils/exams.js";
import { PASS_FIELD } from "./SubjectDialog.jsx";

/** Makes an assessment that already exists a subject of the exam. */
export default function ExistingSubjectDialog({ exam, onClose }) {
  const { save } = useExamActions();
  const userId = useAuthStore((state) => state.user?.id);
  const params = exam.instituteId ? { scope: "institute", instituteId: exam.instituteId } : { scope: "mine" };
  const { data, isError } = useQuery({
    queryKey: [SCOPED_ASSESSMENTS_KEY, userId, params],
    queryFn: async () => (await fetchScopedAssessmentsApi(params)).data?.data ?? [],
    staleTime: 0,
  });
  const choices = getAddableAssessments(data ?? [], exam);
  const placeholder = isError
    ? "The assessments could not be loaded"
    : !data
      ? "Loading assessments..."
      : choices.length === 0
        ? "None can be added"
        : "Choose an assessment";

  return (
    <FormDialog
      title="Use an existing assessment"
      fields={[
        {
          name: "assessmentId",
          label: "Assessment",
          options: [
            { value: "", label: placeholder },
            ...choices.map(({ id, title, instructor_name: teacher }) => ({
              value: String(id),
              label: exam.isShared ? `${title} (${teacher})` : title,
            })),
          ],
          hint: "It keeps its students and times. Assessments that already belong to an exam are left out.",
        },
        PASS_FIELD,
      ]}
      schema={existingSubjectSchema}
      initialValues={{ assessmentId: "", passPercent: "40" }}
      submitLabel="Add to exam"
      onSubmit={async ({ assessmentId, passPercent }) => {
        await save(
          addSubjectApi(exam.id, { assessmentId: Number(assessmentId), passPercent: toPassPercent(passPercent) }),
          "Assessment added to the exam."
        );
        onClose();
      }}
      onClose={onClose}
    />
  );
}
