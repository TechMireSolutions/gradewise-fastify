"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { focusRing } from "@/lib/ui.js";
import AnalyticsContent from "@/components/analytics/AnalyticsContent.jsx";
import AnalyticsTable from "@/components/analytics/AnalyticsTable.jsx";
import { FilterRow, FilterSelect, PeriodSelect } from "@/components/analytics/AnalyticsFilters.jsx";
import { CLASS_COLUMNS, STUDENT_CLASS_COLUMN, STUDENT_COLUMN, TEACHER_COLUMN, TITLE_COLUMN } from "@/components/analytics/assessmentColumns.jsx";
import { useInstituteAnalytics } from "@/hooks/useAnalytics.js";
import { useInstituteClasses } from "@/hooks/useInstitutes.js";
import { FIGURE_COLUMNS, formatPercent, STUDENT_COUNT_COLUMN } from "@/utils/analytics.js";
import { getClassLabel } from "@/utils/institutes.js";
import ReportCardDialog from "./ReportCardDialog.jsx";

const linkClass = cn("rounded text-start text-primary hover:underline", focusRing);
const count = (header, key) => ({ header, value: (row) => row[key], isNumber: true });

const EXAM_COLUMNS = [
  {
    header: "Exam",
    value: ({ title }) => title,
    render: ({ id, title, isFinal }) => (
      <>
        <Link href={`/instructor/exams/${id}?tab=results`} className={linkClass}>
          <bdi>{title}</bdi>
        </Link>
        {!isFinal && <span className="block text-xs font-normal text-muted-foreground">So far</span>}
      </>
    ),
  },
  count("Subjects", "subjects"),
  count("Students", "students"),
  { ...count("Average", "average"), render: ({ average }) => formatPercent(average) },
  count("Passed", "passed"),
  count("Failed", "failed"),
];

/** Everything about the institute's results, for its owner and admins. */
export default function AnalyticsPanel({ institute }) {
  const { classes } = useInstituteClasses(institute.id);
  const [period, setPeriod] = useState("all");
  const [classId, setClassId] = useState("");
  const [student, setStudent] = useState(null);
  const query = useInstituteAnalytics(institute.id, { period, classId });

  const studentColumn = {
    ...STUDENT_COLUMN,
    render: (row) => (
      <>
        <button type="button" onClick={() => setStudent(row)} aria-label={`Open the report card of ${row.name}`} className={cn(linkClass, "-my-2.5 min-h-11 cursor-pointer font-medium")}>
          <bdi>{row.name}</bdi>
        </button>
        {row.signInName && <bdi className="block text-xs font-normal text-muted-foreground">{row.signInName}</bdi>}
      </>
    ),
  };

  const renderTables = (data) => (
    <>
      <AnalyticsTable
        title="Newest exams"
        subtitle="Up to 10, whatever the period. A subject that was missed counts as 0 here."
        columns={EXAM_COLUMNS}
        rows={data.exams}
      />
      <AnalyticsTable title="By class" columns={[...CLASS_COLUMNS, STUDENT_COUNT_COLUMN, ...FIGURE_COLUMNS]} rows={data.classes} fileName={`${institute.code}_classes.csv`} />
      <AnalyticsTable title="By teacher" columns={[{ header: "Teacher", value: ({ name }) => name }, STUDENT_COUNT_COLUMN, ...FIGURE_COLUMNS]} rows={data.teachers} fileName={`${institute.code}_teachers.csv`} />
      <AnalyticsTable
        title="By student"
        subtitle="Choose a student for the report card. Results you have not released count here, but are not in the report card."
        columns={[studentColumn, STUDENT_CLASS_COLUMN, ...FIGURE_COLUMNS]}
        rows={data.students}
        fileName={`${institute.code}_students.csv`}
      />
      <AnalyticsTable title="By assessment" columns={[TITLE_COLUMN, TEACHER_COLUMN, ...FIGURE_COLUMNS]} rows={data.assessments} fileName={`${institute.code}_assessments.csv`} />
    </>
  );

  return (
    <>
      <FilterRow>
        <PeriodSelect value={period} onChange={setPeriod} />
        {classes.length > 0 && (
          <FilterSelect
            label="Class"
            value={classId}
            onChange={setClassId}
            options={[{ value: "", label: "All classes" }, ...classes.map((item) => ({ value: String(item.id), label: getClassLabel(item) }))]}
          />
        )}
      </FilterRow>
      <AnalyticsContent
        query={query}
        emptyText="Averages appear here once students finish the institute's assessments."
        showsEmpty={({ exams }) => exams.length > 0}
      >
        {renderTables}
      </AnalyticsContent>
      {student && <ReportCardDialog institute={institute} student={student} onClose={() => setStudent(null)} />}
    </>
  );
}
