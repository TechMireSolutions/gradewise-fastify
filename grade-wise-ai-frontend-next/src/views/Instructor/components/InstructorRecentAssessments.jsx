import Link from "next/link";
import { cn } from "@/lib/cn.js";
import { btn, focusRing } from "@/lib/ui.js";
import EmptyState from "@/components/ui/EmptyState.jsx";
import ErrorState from "@/components/ui/ErrorState.jsx";
import {
  DashboardSectionCard,
  TableSkeleton,
} from "@/components/dashboard/shared/index.js";
import {
  FaPen,
  FaClipboardList,
} from "react-icons/fa";
import AssessmentGrid from "../AssessmentManagement/components/AssessmentGrid.jsx";
import AssessmentTable from "../AssessmentManagement/components/AssessmentTable.jsx";

export default function InstructorRecentAssessments({
  assessments = [],
  loading = false,
  error = null,
  onRetry,
  retrying = false,
  onOpenDelete,
  onOpenPaper,
}) {
  const displayedAssessments = Array.isArray(assessments)
    ? assessments.slice(0, 5)
    : [];

  return (
    <DashboardSectionCard
      title="Recent Assessments"
      icon={FaClipboardList}
      actions={
        <Link
          href="/instructor/assessments"
          className={cn(
            "min-h-11 py-2 px-1 rounded-lg inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400 dark:hover:text-indigo-300 transition-colors",
            focusRing
          )}
        >
          View All Assessments
          <span aria-hidden="true">→</span>
        </Link>
      }
    >
      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState title="Could not load your assessments" message={error} onRetry={onRetry} retrying={retrying} />
      ) : displayedAssessments.length === 0 ? (
        <EmptyState
          icon={FaPen}
          title="No assessments yet"
          description="Create your first assessment to start evaluating your students' learning outcomes."
          action={
            <Link href="/instructor/assessments/create" className={btn.primary}>
              <FaPen aria-hidden="true" />
              Create your first assessment
            </Link>
          }
        />
      ) : (
        <>
          <div className="hidden lg:block">
            <AssessmentTable
              assessments={displayedAssessments}
              onOpenPaper={onOpenPaper}
              onRequestDelete={onOpenDelete}
              label="Recent assessments table"
              className="overflow-hidden rounded-xl border border-border"
            />
          </div>
          <div className="lg:hidden">
            <AssessmentGrid
              assessments={displayedAssessments}
              onOpenPaper={onOpenPaper}
              onRequestDelete={onOpenDelete}
            />
          </div>
        </>
      )}
    </DashboardSectionCard>
  );
}
