import Link from "next/link";
import { btn, sectionLink } from "@/lib/ui.js";
import EmptyState from "@/components/ui/EmptyState.jsx";
import ErrorState from "@/components/ui/ErrorState.jsx";
import {
  DashboardSectionCard,
  TableSkeleton,
} from "@/components/dashboard/shared/index.js";
import { FaArrowRight, FaPen } from "react-icons/fa";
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
      bodyClassName=""
      actions={
        <Link
          href="/instructor/assessments"
          className={sectionLink}
        >
          View All Assessments
          <FaArrowRight className="size-3 rtl:rotate-180" aria-hidden="true" />
        </Link>
      }
    >
      {loading ? (
        <TableSkeleton rows={5} />
      ) : error ? (
        <ErrorState title="Could not load your assessments" message={error} onRetry={onRetry} retrying={retrying} className="border-0" />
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
          className="border-0"
        />
      ) : (
        <>
          <div className="hidden lg:block">
            <AssessmentTable
              assessments={displayedAssessments}
              onOpenPaper={onOpenPaper}
              onRequestDelete={onOpenDelete}
              label="Recent assessments table"
              className=""
            />
          </div>
          <div className="lg:hidden">
            <AssessmentGrid
              isFlush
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
