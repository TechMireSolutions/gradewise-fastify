import { FaCalendarAlt } from "react-icons/fa";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { formatDateTime } from "@/utils/formatDate.js";
import { getTimetable, getWindowState } from "@/utils/examWindow.js";
import { getSource } from "@/utils/studentAssessments.js";

/** Exams with an opening or closing time that can still be taken. Nothing when there are none. */
export default function ExamTimetable({ assessments, now }) {
  const exams = getTimetable(assessments, now);
  if (exams.length === 0) return null;
  return (
    <DashboardSectionCard title="Timetable" icon={FaCalendarAlt}>
      <ul aria-label="Timetable" className="divide-y divide-border">
        {exams.map((exam) => (
          <li key={exam.id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="font-medium text-foreground break-words">
                <bdi>{exam.title}</bdi>
              </p>
              <bdi className="text-sm text-muted-foreground">{getSource(exam).label}</bdi>
            </div>
            <p className="text-sm text-secondary-foreground tabular-nums">
              {getWindowState(exam, now) === "upcoming" ? `Opens ${formatDateTime(exam.opensAt)}` : "Open now"}
              {exam.closesAt && `, closes ${formatDateTime(exam.closesAt)}`}
            </p>
          </li>
        ))}
      </ul>
    </DashboardSectionCard>
  );
}
