"use client";

import { cn } from "@/lib/cn.js";
import { accentPanel, btn, card, statSurface, tableHead, tableHeadCell, tableRowHover } from "@/lib/ui.js";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { FaUsers, FaEye } from "react-icons/fa";

function PendingGradingNote({ count }) {
  if (!count) return null;
  return (
    <p className="mt-1 text-xs text-muted-foreground">
      Provisional: {count} awaiting grading
    </p>
  );
}

/** One attempt as the table row and the mobile card both show it. */
function toRow(student, index) {
  const id = student.studentId ?? student.student_id ?? student.id;
  const isCompleted = student.status === "completed";
  return {
    id,
    key: student.attemptId ?? student.attempt_id ?? `${id ?? index}-${index}`,
    name: student.name || `Student ${id ?? ""}`,
    questionCount: student.total_questions ?? student.totalQuestions ?? 0,
    correctCount: student.correct_answers ?? student.correctAnswers ?? 0,
    score: student.percentage != null ? `${student.percentage}%` : (student.score ?? "—"),
    timeUsed: student.time_used ?? student.timeUsed ?? "—",
    pendingGrading: student.pendingGrading,
    isCompleted,
    canView: Boolean(id) && isCompleted,
  };
}

function ViewAnswersButton({ row, label, onView, className }) {
  return (
    <button
      type="button"
      disabled={!row.canView}
      onClick={() => onView(row.id)}
      className={cn(
        btn.primary,
        "px-5 min-h-11 items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed",
        className
      )}
    >
      <FaEye aria-hidden="true" /> {row.isCompleted ? label : "Not Submitted"}
    </button>
  );
}

function StatTile({ label, value, surfaceClassName, valueClassName = "text-foreground", children }) {
  return (
    <div className={cn(surfaceClassName ?? "bg-input rounded-xl border border-border", "p-3")}>
      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest block mb-1">
        {label}
      </span>
      <span className={cn("text-xl font-bold", valueClassName)}>{value}</span>
      {children}
    </div>
  );
}

export default function AnalyticsStudentTable({
  students = [],
  assessmentTitle = "",
  onViewStudentAnswers,
}) {
  const rows = students.map(toRow);

  return (
    <div>
      {/* Desktop Table */}
      <div className="hidden lg:block mb-10">
        <div className={cn(card, "shadow-2xl overflow-hidden")}>
          <div className="px-6 py-4 border-b border-border bg-input flex items-center gap-3">
            <div className="p-2 rounded-xl bg-violet-500/15 border border-violet-500/20">
              <FaUsers className="text-violet-500 dark:text-violet-400 text-sm" />
            </div>
            <h3 className="text-xl font-bold text-foreground">
              {assessmentTitle || "Enrolled Students Results"}
            </h3>
          </div>
          {students.length > 0 ? (
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Student results table">
              <table className="min-w-full">
                <thead>
                  <tr className={tableHead}>
                    <th className={tableHeadCell}>
                      Student
                    </th>
                    <th className={tableHeadCell}>
                      Questions
                    </th>
                    <th className={tableHeadCell}>
                      Correct
                    </th>
                    <th className={tableHeadCell}>
                      Score
                    </th>
                    <th className={tableHeadCell}>
                      Time Used
                    </th>
                    <th className={tableHeadCell}>
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {rows.map((row) => (
                    <tr key={row.key} className={tableRowHover}>
                      <td className="px-6 py-4 font-semibold text-foreground text-sm">{row.name}</td>
                      <td className="px-6 py-4 text-secondary-foreground font-medium text-sm">
                        {row.questionCount}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge variant="success">{row.correctCount}</StatusBadge>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge variant="info">{row.score}</StatusBadge>
                        <PendingGradingNote count={row.pendingGrading} />
                      </td>
                      <td className="px-6 py-4 text-secondary-foreground text-sm">{row.timeUsed}</td>
                      <td className="px-6 py-4">
                        <ViewAnswersButton
                          row={row}
                          label="View Answers"
                          onView={onViewStudentAnswers}
                          className="inline-flex py-2.5"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState
              icon={FaUsers}
              title="No Students Yet"
              description="No students have completed this assessment."
            />
          )}
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="lg:hidden space-y-4 mb-10">
        {students.length > 0 ? (
          rows.map((row) => (
            <div
              key={row.key}
              style={{ contentVisibility: "auto", containIntrinsicSize: "auto 240px" }}
              className={cn(card, "shadow-2xl p-5")}
            >
              <div className={cn(accentPanel, "rounded-xl p-4 mb-4")}>
                <h4 className="font-bold text-lg text-foreground">{row.name}</h4>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm mb-4">
                <StatTile label="Questions" value={row.questionCount} />
                <StatTile
                  label="Correct"
                  value={row.correctCount}
                  surfaceClassName={statSurface.emerald}
                  valueClassName="text-emerald-700 dark:text-emerald-400"
                />
                <StatTile
                  label="Score"
                  value={row.score}
                  surfaceClassName={statSurface.indigo}
                  valueClassName="text-indigo-700 dark:text-indigo-400"
                >
                  <PendingGradingNote count={row.pendingGrading} />
                </StatTile>
                <StatTile label="Time" value={row.timeUsed} />
              </div>
              <ViewAnswersButton
                row={row}
                label="View Detailed Answers"
                onView={onViewStudentAnswers}
                className="flex w-full justify-center py-3"
              />
            </div>
          ))
        ) : (
          <EmptyState
            icon={FaUsers}
            title="No Results Yet"
            description="No students have completed this assessment yet."
          />
        )}
      </div>
    </div>
  );
}
