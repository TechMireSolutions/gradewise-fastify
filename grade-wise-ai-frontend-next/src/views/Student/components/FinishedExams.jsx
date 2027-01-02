import { useState } from "react";
import Link from "next/link";
import { btnSm } from "@/lib/ui.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { Button } from "@/components/ui/index.js";
import { formatPercent } from "@/utils/analytics.js";
import { formatDate } from "@/utils/formatDate.js";
import { canSeeResults, getResultsPath } from "@/utils/studentAssessments.js";
import { getExamAction } from "@/utils/studentExams.js";
import { describeExamTime, getExamTitle, listExamOwners } from "../utils/examText.js";
import MarkedRow from "./MarkedRow.jsx";

const SHOWN_AT_FIRST = 5;

function describeFinish(entry, result) {
  const { exam, status } = entry;
  if (status === "closed") return describeExamTime(entry) ?? "No attempts left";
  const date = `Completed ${formatDate(exam.completedAt)}`;
  if (exam.isResultHidden) return <>{date}. <span>Results not released yet</span></>;
  return result?.isGrading ? `${date}. Still being graded` : date;
}

/** What the student handed in or missed, newest first. `results` are those of their report, which hold the marks. */
export default function FinishedExams({ entries, results = [] }) {
  const [isLong, setIsLong] = useState(false);
  if (entries.length === 0) return null;
  const marks = new Map(results.map((result) => [result.attemptId, result]));
  const shown = isLong ? entries : entries.slice(0, SHOWN_AT_FIRST);

  return (
    <DashboardSectionCard title="Your marks" bodyClassName="">
      <ul aria-label="Your marks" className="divide-y divide-border">
        {shown.map((entry) => {
          const { exam, status, canOpen } = entry;
          const title = getExamTitle(exam);
          const result = canSeeResults(exam) ? marks.get(exam.attemptId) : undefined;
          const action = getExamAction(entry);
          return (
            <MarkedRow
              key={exam.id}
              mark={result?.percentage == null || result.isGrading ? null : formatPercent(result.percentage)}
              title={title}
              source={listExamOwners(exam)}
              note={describeFinish(entry, result)}
            >
              {status === "done" && (
                <>
                  {canSeeResults(exam) && (
                    <Link href={getResultsPath(exam.attemptId)} className={btnSm.secondary} aria-label={`View results: ${title}`}>
                      View results
                    </Link>
                  )}
                  {canOpen && (
                    <Link href={`/student/assessments/${exam.id}/take`} className={btnSm.secondary} aria-label={`${action}: ${title}`}>
                      {action}
                    </Link>
                  )}
                </>
              )}
            </MarkedRow>
          );
        })}
      </ul>
      {entries.length > shown.length && (
        <div className="border-t border-border p-3 text-center">
          <Button type="button" variant="secondary" size="sm" onClick={() => setIsLong(true)}>
            Show all {entries.length}
          </Button>
        </div>
      )}
    </DashboardSectionCard>
  );
}
