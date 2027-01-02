import Link from "next/link";
import { btnSm } from "@/lib/ui.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import StatusBadge from "@/components/ui/StatusBadge.jsx";
import { getExamAction } from "@/utils/studentExams.js";
import { describeExamTime, getExamBadge, getExamTitle, listExamOwners } from "../utils/examText.js";

/** Every other exam that is open or will open, most urgent first. Nothing when there are none. */
export default function ExamsToTake({ entries }) {
  if (entries.length === 0) return null;
  return (
    <DashboardSectionCard title="Also to take" bodyClassName="">
      <ul aria-label="Also to take" className="divide-y divide-border">
        {entries.map((entry) => {
          const { exam, status, canOpen } = entry;
          const title = getExamTitle(exam);
          const action = getExamAction(entry);
          const time = describeExamTime(entry);
          return (
            <li
              key={exam.id}
              className="@container px-4 py-4 [content-visibility:auto] [contain-intrinsic-size:1px_92px] sm:px-6"
            >
              <div className="flex flex-col gap-3 @lg:flex-row @lg:items-center @lg:justify-between">
                <div className="min-w-0">
                  <h3 className="font-semibold text-foreground break-words">
                    <bdi>{title}</bdi>
                  </h3>
                  <bdi className="block truncate text-sm text-muted-foreground">{listExamOwners(exam)}</bdi>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <StatusBadge {...getExamBadge(status)} size="sm" />
                    {time && <span className="text-sm text-secondary-foreground tabular-nums">{time}</span>}
                  </div>
                </div>
                {canOpen && (
                  <Link
                    href={`/student/assessments/${exam.id}/take`}
                    aria-label={`${action}: ${title}`}
                    className={`${btnSm.secondary} shrink-0 self-start @lg:self-center`}
                  >
                    {action}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </DashboardSectionCard>
  );
}
