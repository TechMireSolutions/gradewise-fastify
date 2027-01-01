import { cn } from "@/lib/cn.js";
import { card, tableRowHover } from "@/lib/ui.js";
import Button from "@/components/ui/Button.jsx";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import StaffBadge from "@/components/ui/StaffBadge.jsx";
import PdfDownloadButton from "@/components/analytics/PdfDownloadButton.jsx";
import { formatScore } from "@/utils/questionResult.js";
import { FaEye } from "react-icons/fa";

/** One attempt as the table row and the mobile card both show it. */
export function toRow(student, index) {
  const id = student.studentId ?? student.student_id ?? student.id;
  const isCompleted = student.status === "completed";
  return {
    id,
    key: student.attemptId ?? student.attempt_id ?? `${id ?? index}-${index}`,
    name: student.name || `Student ${id ?? ""}`,
    questionCount: student.total_questions ?? student.totalQuestions ?? 0,
    correctCount: student.correct_answers ?? student.correctAnswers ?? 0,
    score: student.percentage != null ? `${student.percentage}%` : (student.score ?? "—"),
    marks: isCompleted && student.totalMarks > 0 ? formatScore(student.score, student.totalMarks) : null,
    timeUsed: student.time_used ?? student.timeUsed ?? "—",
    pendingGrading: student.pendingGrading,
    toReview: student.toReview,
    isCompleted,
    isEnrolled: student.isEnrolled !== false,
    isStaff: Boolean(student.isStaff),
    canView: Boolean(id) && isCompleted,
  };
}

/** Results stay listed after a student is removed from the assessment. */
function Badges({ row }) {
  return (
    <>
      {row.isStaff && <StaffBadge />}
      {!row.isEnrolled && (
        <StatusBadge variant="neutral" size="sm">
          Not enrolled
        </StatusBadge>
      )}
    </>
  );
}

function ScoreNotes({ row }) {
  return (
    <>
      {row.marks && <p className="mt-1 text-xs text-muted-foreground tabular-nums">{row.marks} marks</p>}
      {row.pendingGrading > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">Provisional: {row.pendingGrading} awaiting grading</p>
      )}
      {row.toReview > 0 && <p className="mt-1 text-xs text-muted-foreground">{row.toReview} to review</p>}
    </>
  );
}

function RowActions({ row, label, onView, onDownload, loading, className }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={!row.canView}
        loading={loading}
        onClick={() => onView(row.id)}
        aria-label={row.isCompleted ? `${label} of ${row.name}` : undefined}
        className={className}
      >
        {!loading && <FaEye aria-hidden="true" />} {row.isCompleted ? label : "Not Submitted"}
      </Button>
      {row.canView && (
        <PdfDownloadButton
          variant="secondary"
          size="sm"
          onDownload={() => onDownload(row.id)}
          aria-label={`Download the report of ${row.name} as PDF`}
          className={className}
        >
          Report
        </PdfDownloadButton>
      )}
    </div>
  );
}

export function StudentTableRow({ row, ...actions }) {
  return (
    <tr className={tableRowHover}>
      <th scope="row" className="px-6 py-4 text-start font-semibold text-foreground text-sm">
        <div className="flex flex-wrap items-center gap-2">
          {row.name}
          <Badges row={row} />
        </div>
      </th>
      <td className="px-6 py-4 text-secondary-foreground text-sm tabular-nums">{row.questionCount}</td>
      <td className="px-6 py-4 text-secondary-foreground text-sm tabular-nums">{row.correctCount}</td>
      <td className="px-6 py-4">
        <span className="text-sm font-semibold tabular-nums text-foreground">{row.score}</span>
        <ScoreNotes row={row} />
      </td>
      <td className="px-6 py-4 text-secondary-foreground text-sm tabular-nums">{row.timeUsed}</td>
      <td className="px-6 py-4">
        <RowActions row={row} label="View Answers" {...actions} />
      </td>
    </tr>
  );
}

function StatTile({ label, value, children }) {
  return (
    <div className="rounded-lg border border-border bg-btn-secondary p-3">
      <span className="mb-1 block text-xs font-semibold text-muted-foreground">{label}</span>
      <span className="text-xl font-semibold text-foreground tabular-nums">{value}</span>
      {children}
    </div>
  );
}

export function StudentResultCard({ row, ...actions }) {
  return (
    <div style={{ contentVisibility: "auto", containIntrinsicSize: "auto 240px" }} className={cn(card, "p-5")}>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 break-words text-lg font-semibold text-foreground">{row.name}</h3>
        <Badges row={row} />
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 text-sm">
        <StatTile label="Questions" value={row.questionCount} />
        <StatTile label="Correct" value={row.correctCount} />
        <StatTile label="Score" value={row.score}>
          <ScoreNotes row={row} />
        </StatTile>
        <StatTile label="Time" value={row.timeUsed} />
      </div>
      <RowActions row={row} label="View Detailed Answers" className="w-full" {...actions} />
    </div>
  );
}
