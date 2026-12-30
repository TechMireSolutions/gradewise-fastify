"use client";

import { cn } from "@/lib/cn.js";
import { accentPanel, btn, card, statSurface, tableHead, tableRowHover } from "@/lib/ui.js";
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

export default function AnalyticsStudentTable({
  students = [],
  assessmentTitle = "",
  onViewStudentAnswers,
}) {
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
                    <th className="px-6 py-3.5 text-start text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Student
                    </th>
                    <th className="px-6 py-3.5 text-start text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Questions
                    </th>
                    <th className="px-6 py-3.5 text-start text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Correct
                    </th>
                    <th className="px-6 py-3.5 text-start text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Score
                    </th>
                    <th className="px-6 py-3.5 text-start text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Time Used
                    </th>
                    <th className="px-6 py-3.5 text-start text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {students.map((s, idx) => {
                    const studentId = s.studentId ?? s.student_id ?? s.id;
                    const rowKey = s.attemptId ?? s.attempt_id ?? `${studentId ?? idx}-${idx}`;
                    return (
                    <tr key={rowKey} className={cn(tableRowHover, "transition-colors duration-150")}>
                      <td className="px-6 py-4 font-semibold text-foreground text-sm">
                        {s.name || `Student ${studentId ?? ""}`}
                      </td>
                      <td className="px-6 py-4 text-secondary-foreground font-medium text-sm">
                        {s.total_questions ?? s.totalQuestions ?? 0}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge variant="success">
                          {s.correct_answers ?? s.correctAnswers ?? 0}
                        </StatusBadge>
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge variant="info">
                          {s.percentage != null ? `${s.percentage}%` : s.score != null ? s.score : "—"}
                        </StatusBadge>
                        <PendingGradingNote count={s.pendingGrading} />
                      </td>
                      <td className="px-6 py-4 text-secondary-foreground text-sm">
                        {s.time_used ?? s.timeUsed ?? "—"}
                      </td>
                      <td className="px-6 py-4">
                        <button
                          type="button"
                          disabled={!studentId || s.status !== "completed"}
                          onClick={() => studentId && onViewStudentAnswers(studentId)}
                          className={cn(btn.primary, "px-5 py-2.5 min-h-11 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed")}
                        >
                          <FaEye /> {s.status === "completed" ? "View Answers" : "Not Submitted"}
                        </button>
                      </td>
                    </tr>
                    );
                  })}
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
          students.map((s, idx) => {
            const studentId = s.studentId ?? s.student_id ?? s.id;
            const rowKey = s.attemptId ?? s.attempt_id ?? `${studentId ?? idx}-${idx}`;
            return (
            <div
              key={rowKey}
              style={{ contentVisibility: "auto", containIntrinsicSize: "auto 240px" }}
              className={cn(card, "shadow-2xl p-5")}
            >
              <div className={cn(accentPanel, "rounded-xl p-4 mb-4")}>
                <h4 className="font-bold text-lg text-foreground">
                  {s.name || `Student ${studentId ?? ""}`}
                </h4>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm mb-4">
                <div className="bg-input rounded-xl border border-border p-3">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest block mb-1">
                    Questions
                  </span>
                  <span className="text-xl font-bold text-foreground">{s.total_questions ?? s.totalQuestions ?? 0}</span>
                </div>
                <div className={cn(statSurface.emerald, "p-3")}>
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest block mb-1">
                    Correct
                  </span>
                  <span className="text-xl font-bold text-emerald-700 dark:text-emerald-400">{s.correct_answers ?? s.correctAnswers ?? 0}</span>
                </div>
                <div className={cn(statSurface.indigo, "p-3")}>
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest block mb-1">
                    Score
                  </span>
                  <span className="text-xl font-bold text-indigo-700 dark:text-indigo-400">{s.percentage != null ? `${s.percentage}%` : s.score ?? "—"}</span>
                  <PendingGradingNote count={s.pendingGrading} />
                </div>
                <div className="bg-input rounded-xl border border-border p-3">
                  <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest block mb-1">
                    Time
                  </span>
                  <span className="text-xl font-bold text-foreground">{s.time_used ?? s.timeUsed ?? "—"}</span>
                </div>
              </div>
              <button
                type="button"
                disabled={!studentId || s.status !== "completed"}
                onClick={() => studentId && onViewStudentAnswers(studentId)}
                className={cn(btn.primary, "w-full py-3 px-5 min-h-11 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed")}
              >
                <FaEye /> {s.status === "completed" ? "View Detailed Answers" : "Not Submitted"}
              </button>
            </div>
            );
          })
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
