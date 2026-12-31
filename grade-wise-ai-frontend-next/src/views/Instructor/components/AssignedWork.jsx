import Link from "next/link";
import { FaPen } from "react-icons/fa";
import { btnSm } from "@/lib/ui.js";
import { DashboardSectionCard } from "@/components/dashboard/shared/index.js";
import { getAssignedWork } from "@/utils/assessmentStatus.js";
import { describeWindow } from "@/utils/formatDate.js";

/** Subjects of an institute's exams that this teacher still has to write. Nothing when there are none. */
export default function AssignedWork({ assessments }) {
  const work = getAssignedWork(assessments);
  if (work.length === 0) return null;
  return (
    <DashboardSectionCard
      title="Assigned to you"
      subtitle="Students cannot start these exams until you save the questions."
      icon={FaPen}
    >
      <ul aria-label="Assigned to you" className="divide-y divide-border">
        {work.map((subject) => (
          <li key={subject.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0">
              <p className="font-medium text-foreground break-words">
                <bdi>{subject.title}</bdi>
              </p>
              <p className="text-sm text-muted-foreground">
                <bdi>{[subject.exam_title, subject.institute_name].filter(Boolean).join(", ")}</bdi>
              </p>
              {describeWindow(subject) && <p className="text-sm text-secondary-foreground tabular-nums">{describeWindow(subject)}</p>}
            </div>
            <Link
              href={`/instructor/assessments/${subject.id}/edit`}
              className={btnSm.primary}
              aria-label={`Write the questions of ${subject.title}`}
            >
              Write questions
            </Link>
          </li>
        ))}
      </ul>
    </DashboardSectionCard>
  );
}
