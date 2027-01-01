import AnalyticsTable from "@/components/analytics/AnalyticsTable.jsx";
import { CLASS_COLUMNS, STUDENT_CLASS_COLUMN, STUDENT_COLUMN, TITLE_COLUMN } from "@/components/analytics/assessmentColumns.jsx";
import { FIGURE_COLUMNS, formatPercent, STUDENT_COUNT_COLUMN } from "@/utils/analytics.js";
import usePublicSettings from "@/hooks/usePublicSettings.js";
import { QUESTION_TYPE_META } from "@/views/Instructor/AssessmentManagement/utils/questionBlockTypes.js";

const WHOSE_COLUMN = { header: "For", value: ({ instituteName }) => instituteName ?? "Private" };
const WEAKEST_COLUMNS = [
  { ...TITLE_COLUMN, render: ({ assessmentId, title }) => TITLE_COLUMN.render({ id: assessmentId, title }) },
  { header: "Question type", value: ({ questionType }) => QUESTION_TYPE_META[questionType]?.label ?? questionType },
  { header: "Questions answered", value: ({ questions }) => questions, isNumber: true },
  { header: "Marks earned", value: ({ percentage }) => percentage, render: ({ percentage }) => formatPercent(percentage), isNumber: true },
];

export default function TeacherTables({ summary }) {
  const { weakPercent } = usePublicSettings().exams;
  return (
    <>
      <AnalyticsTable
        title="Students who may need help"
        subtitle={`Average below ${weakPercent}%, lowest first`}
        columns={[STUDENT_COLUMN, STUDENT_CLASS_COLUMN, ...FIGURE_COLUMNS]}
        rows={summary.needingHelp}
      />
      <AnalyticsTable
        title="Where students lose marks"
        subtitle="By question type, because every student gets different questions"
        columns={WEAKEST_COLUMNS}
        rows={summary.weakest}
        getKey={({ assessmentId, questionType }) => `${assessmentId}-${questionType}`}
      />
      <AnalyticsTable title="By class" columns={[...CLASS_COLUMNS, STUDENT_COUNT_COLUMN, ...FIGURE_COLUMNS]} rows={summary.classes} />
      <AnalyticsTable
        title="By assessment"
        columns={[TITLE_COLUMN, WHOSE_COLUMN, ...FIGURE_COLUMNS]}
        rows={summary.assessments}
        fileName="my_assessments.csv"
      />
    </>
  );
}
