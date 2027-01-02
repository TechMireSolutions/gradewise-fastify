"use client";

import { useState } from "react";
import { FaChartBar, FaDownload } from "react-icons/fa";
import { cn } from "@/lib/cn.js";
import { card, focusRing, statusTone, tableHead, tableHeadCell } from "@/lib/ui.js";
import { useExamResults } from "@/hooks/useExams.js";
import { DashboardStatCard, DashboardStatGrid, TableSkeleton } from "@/components/dashboard/shared/index.js";
import { Button, EmptyState, ErrorState, Label, Select, StatusBadge } from "@/components/ui/index.js";
import { formatAverage } from "@/utils/analytics.js";
import { buildExamCsv, describeSubjectResult, describeVerdict, getReleaseWarning, sortByResult } from "@/utils/exams.js";
import { downloadCsv } from "@/utils/exportCsv.js";
import { getErrorMessage } from "@/utils/getErrorMessage.js";

const cell = "px-6 py-3 text-sm tabular-nums whitespace-nowrap";
const percent = (value) => (value == null ? "—" : `${value}%`);
const verdictVariant = ({ isPassed }) => (isPassed == null ? "neutral" : isPassed ? "success" : "danger");

/** Everyone's result, for whoever runs the exam. */
export default function ExamResultsPanel({ exam }) {
  const { data: results, isError, error, isFetching, refetch } = useExamResults(exam.id);
  const [className, setClassName] = useState("");

  if (isError && !results) {
    return <ErrorState title="Could not load the results" message={getErrorMessage(error)} onRetry={refetch} retrying={isFetching} />;
  }
  if (!results) return <TableSkeleton rows={5} />;
  if (results.students.length === 0) {
    return <EmptyState icon={FaChartBar} title="No results yet" description="Add subjects and students first." />;
  }

  const { subjects } = results;
  const classNames = [...new Set(results.students.map((student) => student.className).filter(Boolean))].sort();
  const shown = sortByResult(results.students.filter((student) => !className || student.className === className));
  const warning = getReleaseWarning(results);

  return (
    <>
      <DashboardStatGrid columns={4} className="mb-6 sm:mb-6">
        <DashboardStatCard label="Students" value={results.students.length} />
        <DashboardStatCard label="Average" value={results.average == null ? null : formatAverage(results.average)} />
        <DashboardStatCard label="Passed every subject" value={results.passed} />
        <DashboardStatCard label="Failed a subject" value={results.failed} />
      </DashboardStatGrid>

      {warning && <p className={cn("mb-6 rounded-lg border px-4 py-3 text-sm text-pretty", statusTone.warning)}>{warning}</p>}

      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        {classNames.length > 1 ? (
          <div>
            <Label htmlFor="result-class">Class</Label>
            <Select id="result-class" value={className} onChange={(event) => setClassName(event.target.value)}>
              <option value="">All classes</option>
              {classNames.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </Select>
          </div>
        ) : (
          <span />
        )}
        <Button type="button" variant="secondary" onClick={() => downloadCsv(buildExamCsv({ subjects, students: shown }), `${exam.title}.csv`)}>
          <FaDownload aria-hidden="true" />
          Download as CSV
        </Button>
      </div>

      <div className={cn(card, "overflow-hidden")}>
        <div className={cn("overflow-x-auto", focusRing)} tabIndex={0} role="region" aria-label="Results">
          <table className="w-full border-collapse text-start">
            <thead>
              <tr className={tableHead}>
                {["Rank in class", "Student", ...subjects.map(({ id, title }) => <bdi key={id}>{title}</bdi>), "Total", "Percent", "Result"].map((text, index) => (
                  <th key={index} scope="col" className={tableHeadCell}>
                    {text}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {shown.map((student) => (
                <tr key={student.id}>
                  <td className={cn(cell, "text-muted-foreground")}>{student.rank ?? "—"}</td>
                  <th scope="row" className="px-6 py-3 text-start text-sm font-medium text-foreground">
                    <bdi>{student.name}</bdi>
                    {student.className && <span className="block text-xs font-normal text-muted-foreground">{student.className}</span>}
                  </th>
                  {subjects.map(({ id }) => {
                    const own = student.subjects.find((subject) => subject.id === id);
                    return (
                      <td key={id} className={cn(cell, own?.isPassed === false ? "font-medium text-red-700 dark:text-red-400" : "text-secondary-foreground")}>
                        {own ? describeSubjectResult(own) : <span className="text-muted-foreground">Not taking it</span>}
                      </td>
                    );
                  })}
                  <td className={cn(cell, "text-secondary-foreground")}>
                    {student.score} / {student.totalMarks}
                  </td>
                  <td className={cn(cell, "font-medium text-foreground")}>{percent(student.percentage)}</td>
                  <td className={cell}>
                    <StatusBadge variant={verdictVariant(student)}>{describeVerdict(student)}</StatusBadge>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t border-border bg-card-header">
                <td />
                <th scope="row" className="px-6 py-3 text-start text-sm font-medium text-foreground">
                  Average of everyone
                </th>
                {subjects.map(({ id, average }) => (
                  <td key={id} className={cn(cell, "text-secondary-foreground")}>
                    {percent(average)}
                  </td>
                ))}
                <td />
                <td className={cn(cell, "font-medium text-foreground")}>{percent(results.average)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </>
  );
}
